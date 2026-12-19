const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { compressImage, readText, formatBytes } = require('./imageTools');
const { transcribe, MAX_SECONDS } = require('./transcribe');

const MAX_EMBED_TEXT = 4000;

function textPayload({ title, text, footer, color, filename }) {
    if (text.length <= MAX_EMBED_TEXT) {
        return {
            embeds: [new EmbedBuilder().setColor(color).setTitle(title).setDescription(text).setFooter({ text: footer })],
        };
    }
    return {
        content: `**${title}**\n-# ${footer}. It was too long for a message, so here's a file.`,
        files: [new AttachmentBuilder(Buffer.from(text, 'utf8'), { name: filename })],
    };
}

function userError(error) {
    const message = String(error?.message ?? '');
    if (/too large/i.test(message)) return 'That file is too big for me.';
    if (/private address|http\(s\)/i.test(message)) return 'I can\'t open that link.';
    if (/unsupported image format|Input buffer contains unsupported/i.test(message)) return 'That doesn\'t look like an image I can open.';
    if (/no audio/i.test(message)) return 'There\'s no audio in that file.';
    if (/ffmpeg failed/i.test(message)) return 'I couldn\'t read the audio in that file.';
    return null;
}

async function compressReply(media, options) {
    try {
        const result = await compressImage(media.url, options);
        const saved = result.before - result.after;
        const percent = Math.round((saved / result.before) * 100);
        const base = (media.name ?? 'image').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '_').slice(0, 60) || 'image';
        const summary = result.unchanged
            ? `That image is already as small as I can make it (${formatBytes(result.before)}).`
            : `🗜️ ${formatBytes(result.before)} → **${formatBytes(result.after)}** (${percent}% smaller, ${result.width}×${result.height})`;
        return {
            content: summary,
            files: [new AttachmentBuilder(result.buffer, { name: `${base}-compressed.${result.ext}` })],
        };
    } catch (error) {
        const known = userError(error);
        if (!known) console.error('[compress] failed:', error);
        return { error: known ?? 'I couldn\'t compress that image.' };
    }
}

async function ocrReply(media, lang) {
    try {
        const result = await readText(media.url, lang);
        if (!result.text) return { error: 'I couldn\'t find any text in that image.' };
        return textPayload({
            title: '📝 Text from the image',
            text: result.text,
            footer: `${result.language} · ${result.confidence}% sure`,
            color: 0x5865f2,
            filename: 'text.txt',
        });
    } catch (error) {
        const known = userError(error);
        if (!known) console.error('[ocr] failed:', error);
        return { error: known ?? 'I couldn\'t read that image.' };
    }
}

function clock(seconds) {
    const s = Math.round(seconds);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

async function transcribeReply(media, language) {
    if (media.duration && media.duration > MAX_SECONDS * 3) {
        return { error: `That's too long. I can transcribe up to ${MAX_SECONDS / 60} minutes.` };
    }
    try {
        const result = await transcribe(media.url, language);
        if (!result.text) return { error: 'I couldn\'t hear anyone talking in that.' };
        return textPayload({
            title: '🎙️ Transcript',
            text: result.text,
            footer: `${clock(result.seconds)} of audio${result.truncated ? ` (only the first ${MAX_SECONDS / 60} minutes)` : ''}`,
            color: 0xeb459e,
            filename: 'transcript.txt',
        });
    } catch (error) {
        const known = userError(error);
        if (!known) console.error('[transcribe] failed:', error);
        return { error: known ?? 'I couldn\'t transcribe that.' };
    }
}

module.exports = { compressReply, ocrReply, transcribeReply };
