const { fetchLimited } = require('../safeFetch');

const IMAGE_EXT = /\.(png|jpe?g|webp|gif|bmp|tiff?|avif)(?:$|\?)/i;
const MEDIA_EXT = /\.(mp4|mov|webm|mkv|m4v|avi|mp3|m4a|ogg|oga|opus|wav|flac|aac)(?:$|\?)/i;

function isImage(item) {
    return item.contentType?.startsWith('image/') || IMAGE_EXT.test(item.name ?? item.url ?? '');
}

function isAudioOrVideo(item) {
    return /^(audio|video)\//.test(item.contentType ?? '') || MEDIA_EXT.test(item.name ?? item.url ?? '');
}

function fromMessage(message, test) {
    if (!message) return null;
    const attachment = message.attachments?.find((a) => test({ contentType: a.contentType, name: a.name, url: a.url }));
    if (attachment) return { url: attachment.url, name: attachment.name, size: attachment.size, contentType: attachment.contentType, duration: attachment.duration ?? null };

    for (const embed of message.embeds ?? []) {
        const candidates = [embed.video?.url, embed.image?.url, embed.thumbnail?.url].filter(Boolean);
        const url = candidates.find((u) => test({ url: u }));
        if (url) return { url, name: url.split('/').pop().split('?')[0] || 'file', size: null, contentType: null, duration: null };
    }
    return null;
}

async function findInMessage(message, test) {
    const own = fromMessage(message, test);
    if (own) return own;
    if (message?.reference?.messageId) {
        const referenced = await message.fetchReference().catch(() => null);
        return fromMessage(referenced, test);
    }
    return null;
}

async function recentInChannel(channel, test, limit = 15) {
    const messages = await channel?.messages?.fetch({ limit }).catch(() => null);
    for (const message of messages?.values() ?? []) {
        const found = fromMessage(message, test);
        if (found) return found;
    }
    return null;
}

async function download(url, maxBytes) {
    return fetchLimited(url, { maxBytes, timeoutMs: 30000 });
}

module.exports = { isImage, isAudioOrVideo, fromMessage, findInMessage, recentInChannel, download };
