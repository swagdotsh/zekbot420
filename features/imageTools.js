const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { createWorker } = require('tesseract.js');
const { download } = require('./mediaInput');
const { DATA_DIR } = require('../paths');

const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
const OCR_IDLE_MS = 10 * 60 * 1000;
const OCR_CACHE = path.join(DATA_DIR, 'models', 'tesseract');

const OCR_LANGUAGES = {
    eng: 'English',
    spa: 'Spanish',
    fra: 'French',
    deu: 'German',
    por: 'Portuguese',
    ita: 'Italian',
    nld: 'Dutch',
    pol: 'Polish',
    tur: 'Turkish',
    rus: 'Russian',
    ukr: 'Ukrainian',
    ara: 'Arabic',
    hin: 'Hindi',
    jpn: 'Japanese',
    kor: 'Korean',
    chi_sim: 'Chinese (Simplified)',
    chi_tra: 'Chinese (Traditional)',
};

const formatBytes = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

async function compressImage(url, { quality = 70, format = 'auto', maxSide = null } = {}) {
    const input = await download(url, MAX_INPUT_BYTES);
    const meta = await sharp(input, { limitInputPixels: MAX_PIXELS, animated: true }).metadata();
    const animated = (meta.pages ?? 1) > 1;
    const target = format === 'auto' ? (animated ? 'webp' : meta.hasAlpha ? 'webp' : 'jpeg') : format;

    let pipeline = sharp(input, { limitInputPixels: MAX_PIXELS, animated }).rotate();
    if (maxSide) pipeline = pipeline.resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true });

    if (target === 'jpeg') pipeline = pipeline.flatten({ background: '#ffffff' }).jpeg({ quality, mozjpeg: true });
    else if (target === 'webp') pipeline = pipeline.webp({ quality, effort: 5 });
    else if (target === 'png') pipeline = pipeline.png({ quality, palette: true, compressionLevel: 9, effort: 8 });
    else if (target === 'gif') pipeline = pipeline.gif({ effort: 8, colours: Math.max(16, Math.round(256 * (quality / 100))) });

    const output = await pipeline.toBuffer({ resolveWithObject: true });
    const best = output.data.length < input.length ? output.data : input;
    const ext = best === input ? (meta.format === 'jpeg' ? 'jpg' : meta.format) : target === 'jpeg' ? 'jpg' : target;

    return {
        buffer: best,
        ext,
        before: input.length,
        after: best.length,
        width: output.info.width,
        height: output.info.pageHeight ?? output.info.height,
        unchanged: best === input,
    };
}

const workers = new Map();

async function getWorker(lang) {
    let entry = workers.get(lang);
    if (!entry) {
        entry = { worker: fs.promises.mkdir(OCR_CACHE, { recursive: true }).then(() => createWorker(lang, 1, { cachePath: OCR_CACHE })), timer: null, queue: Promise.resolve() };
        workers.set(lang, entry);
        entry.worker.catch(() => workers.delete(lang));
    }
    clearTimeout(entry.timer);
    entry.timer = setTimeout(async () => {
        workers.delete(lang);
        (await entry.worker.catch(() => null))?.terminate().catch(() => {});
    }, OCR_IDLE_MS);
    entry.timer.unref?.();
    return entry;
}

async function prepareForOcr(input) {
    const image = sharp(input, { limitInputPixels: MAX_PIXELS }).rotate();
    const meta = await image.metadata();
    const longest = Math.max(meta.width ?? 0, meta.height ?? 0);
    const scale = longest && longest < 1400 ? Math.min(3, 1400 / longest) : 1;
    let pipeline = image.flatten({ background: '#ffffff' }).grayscale().normalise();
    if (scale > 1) pipeline = pipeline.resize(Math.round(meta.width * scale), Math.round(meta.height * scale), { kernel: 'lanczos3' });
    return pipeline.png().toBuffer();
}

async function readText(url, lang = 'eng') {
    if (!OCR_LANGUAGES[lang]) lang = 'eng';
    const input = await download(url, MAX_INPUT_BYTES);
    const prepared = await prepareForOcr(input);
    const entry = await getWorker(lang);
    const run = entry.queue.then(async () => {
        const worker = await entry.worker;
        const { data } = await worker.recognize(prepared);
        return data;
    });
    entry.queue = run.catch(() => {});
    const data = await run;
    const text = String(data.text ?? '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return { text, confidence: Math.round(data.confidence ?? 0), language: OCR_LANGUAGES[lang] };
}

async function shutdownOcr() {
    for (const [lang, entry] of workers) {
        workers.delete(lang);
        clearTimeout(entry.timer);
        (await entry.worker.catch(() => null))?.terminate().catch(() => {});
    }
}

module.exports = { compressImage, readText, shutdownOcr, formatBytes, OCR_LANGUAGES };
