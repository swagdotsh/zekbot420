const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const media = require('./esmbotMedia');
const { fetchLimited } = require('./safeFetch');

const FFMPEG = process.env.FFMPEG_PATH || require('ffmpeg-static') || 'ffmpeg';
const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 4096;
const MAX_CAPTION = 120;
const IMAGE_TYPE = /^image\/(?:png|jpe?g|gif|webp|avif)\b/i;
const IMAGE_LINK = /https?:\/\/(?:(?:[\w-]+\.)*(?:tenor|giphy|klipy)\.com\/\S|\S+\.(?:png|jpe?g|gif|webp|avif)(?=[?#\s>)]|$))/i;

const run = promisify(execFile);

function isUsable(attachment) {
    return IMAGE_TYPE.test(attachment.contentType ?? '') && !attachment.spoiler && attachment.size <= MAX_INPUT_BYTES
        && Math.max(attachment.width ?? 0, attachment.height ?? 0) <= MAX_SIDE;
}

function hasImage(message) {
    return message.attachments.some(isUsable) || (IMAGE_LINK.test(message.content) && !message.content.includes('||'));
}

function findImage(message) {
    const attachment = message.attachments.find(isUsable);
    if (attachment) return { url: attachment.url, video: false };
    if (!hasImage(message)) return null;
    for (const { data } of message.embeds) {
        const video = data.type === 'gifv' && (data.video?.proxy_url ?? data.video?.url);
        if (video) return { url: video, video: true };
        const image = data.type === 'image' && (data.thumbnail?.proxy_url ?? data.thumbnail?.url);
        if (image) return { url: image, video: false };
    }
    return null;
}

async function videoToGif(buffer) {
    const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'remix-'));
    try {
        const input = path.join(dir, 'input.mp4');
        const output = path.join(dir, 'output.gif');
        await fs.promises.writeFile(input, buffer);
        await run(FFMPEG, [
            '-y', '-hide_banner', '-loglevel', 'error', '-nostdin', '-t', '10', '-i', input,
            '-vf', 'fps=15,scale=\'min(400,iw)\':-2,split[a][b];[a]palettegen[p];[b][p]paletteuse', output,
        ], { timeout: 30000 });
        return await fs.promises.readFile(output);
    } finally {
        await fs.promises.rm(dir, { recursive: true, force: true });
    }
}

function toCaption(text) {
    const plain = String(text ?? '').replace(/<a?:\w+:\d+>/g, ' ').replace(/\s+/g, ' ').trim();
    return plain.length > MAX_CAPTION ? `${plain.slice(0, MAX_CAPTION - 1).trimEnd()}…` : plain;
}

async function captionImage({ url, video }, caption) {
    const downloaded = await fetchLimited(url, { maxBytes: MAX_INPUT_BYTES, timeoutMs: 20000 });
    const { buffer, ext } = await media.applyEffect('caption', { text: caption }, { buffer: video ? await videoToGif(downloaded) : downloaded });
    if (buffer.length > MAX_OUTPUT_BYTES) throw Object.assign(new Error('The captioned image is too large to upload.'), { userFacing: true });
    return { attachment: buffer, name: `remix.${ext}` };
}

module.exports = { isAvailable: media.isAvailable, isUsable, hasImage, findImage, toCaption, captionImage };
