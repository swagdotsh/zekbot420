const path = require('path');
const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const { download } = require('./mediaInput');
const { DATA_DIR } = require('../paths');

const MAX_INPUT_BYTES = 100 * 1024 * 1024;
const MAX_SECONDS = 10 * 60;
const SAMPLE_RATE = 16000;
const MODEL = process.env.WHISPER_MODEL || 'onnx-community/whisper-base';
const IDLE_MS = 15 * 60 * 1000;

let transcriber = null;
let idleTimer = null;
let queue = Promise.resolve();

function decodeAudio(input) {
    return new Promise((resolve, reject) => {
        const ffmpeg = spawn(ffmpegPath, [
            '-hide_banner', '-loglevel', 'error',
            '-i', 'pipe:0',
            '-t', String(MAX_SECONDS),
            '-vn', '-ac', '1', '-ar', String(SAMPLE_RATE),
            '-f', 'f32le', 'pipe:1',
        ], { stdio: ['pipe', 'pipe', 'pipe'] });

        const chunks = [];
        let errors = '';
        ffmpeg.stdout.on('data', (chunk) => chunks.push(chunk));
        ffmpeg.stderr.on('data', (chunk) => { errors += chunk; });
        ffmpeg.on('error', reject);
        ffmpeg.on('close', (code) => {
            const raw = Buffer.concat(chunks);
            if (!raw.length) return reject(new Error(code ? `ffmpeg failed: ${errors.slice(0, 300)}` : 'There\'s no audio in that file.'));
            const samples = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 4));
            resolve(Float32Array.from(samples));
        });
        ffmpeg.stdin.on('error', () => {});
        ffmpeg.stdin.end(input);
    });
}

async function getTranscriber() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(async () => {
        const current = transcriber;
        transcriber = null;
        (await current?.catch(() => null))?.dispose?.().catch?.(() => {});
    }, IDLE_MS);
    idleTimer.unref?.();

    transcriber ??= (async () => {
        const { pipeline, env } = require('@huggingface/transformers');
        env.cacheDir = path.join(DATA_DIR, 'models');
        return pipeline('automatic-speech-recognition', MODEL, { dtype: 'q8' });
    })();
    transcriber.catch(() => { transcriber = null; });
    return transcriber;
}

function isSilent(samples) {
    let peak = 0;
    for (let i = 0; i < samples.length; i += 64) peak = Math.max(peak, Math.abs(samples[i]));
    return peak < 0.01;
}

const LANGUAGES = {
    english: 'English', spanish: 'Spanish', french: 'French', german: 'German', portuguese: 'Portuguese',
    italian: 'Italian', dutch: 'Dutch', polish: 'Polish', turkish: 'Turkish', russian: 'Russian',
    ukrainian: 'Ukrainian', arabic: 'Arabic', hindi: 'Hindi', japanese: 'Japanese', korean: 'Korean',
    chinese: 'Chinese', vietnamese: 'Vietnamese', indonesian: 'Indonesian', swedish: 'Swedish', tagalog: 'Tagalog',
};

async function transcribe(url, language = 'english') {
    if (!LANGUAGES[language]) language = 'english';
    const input = await download(url, MAX_INPUT_BYTES);
    const audio = await decodeAudio(input);
    const seconds = audio.length / SAMPLE_RATE;
    if (seconds < 0.3 || isSilent(audio)) return { text: '', seconds };

    const run = queue.then(async () => {
        const asr = await getTranscriber();
        return asr(audio, { language, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: false });
    });
    queue = run.catch(() => {});
    const result = await run;
    const text = String(Array.isArray(result) ? result.map((r) => r.text).join(' ') : result?.text ?? '')
        .replace(/\s+/g, ' ')
        .trim();
    return { text, seconds, truncated: seconds >= MAX_SECONDS - 1 };
}

module.exports = { transcribe, MAX_SECONDS, LANGUAGES };
