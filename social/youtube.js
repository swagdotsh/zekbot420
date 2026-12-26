const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const TIMEOUT_MS = 15000;
const PAGE_SIZE = 50;
const CHANNEL_ID = /^UC[\w-]{22}$/;
const HANDLE = /^[\p{L}\p{N}_.·-]{3,30}$/u;
const FEEDS = { videos: 'UULF', streams: 'UULV' };
const PAGE_HEADERS = { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en', Cookie: 'SOCS=CAI' };
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };

class YouTubeError extends Error {}

const isConfigured = () => Boolean(process.env.YOUTUBE_API_KEY);

function requireKey() {
    if (!isConfigured()) throw new YouTubeError('YouTube stream alerts need `YOUTUBE_API_KEY` in the bot\'s settings.');
}

const decode = (text = '') => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (match, dec, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? match;
    return String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16));
});

async function api(pathname, params) {
    const query = new URLSearchParams({ ...params, key: process.env.YOUTUBE_API_KEY });
    const response = await fetch(`https://www.googleapis.com/youtube/v3${pathname}?${query}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`YouTube API ${response.status}`);
    return response.json();
}

function safeDecodeUri(text) {
    try {
        return decodeURIComponent(text);
    } catch {
        return text;
    }
}

function parseChannel(input) {
    const text = safeDecodeUri(String(input ?? '').trim());
    const link = text.match(/youtube\.com\/(?:channel\/(UC[\w-]{22})|@([^/?#\s]+))/i);
    if (link?.[1]) return link[1];
    if (!link && CHANNEL_ID.test(text)) return text;
    const handle = link?.[2] ?? text.replace(/^@/, '');
    return HANDLE.test(handle) ? `@${handle.toLowerCase()}` : null;
}

async function lookUpWithKey(channel) {
    const filter = channel.startsWith('@') ? { forHandle: channel } : { id: channel };
    const found = (await api('/channels', { part: 'snippet', ...filter })).items?.[0];
    if (!found) return null;
    return { id: found.id, login: found.snippet.customUrl?.toLowerCase() ?? found.id, display_name: found.snippet.title };
}

async function lookUpPage(channel) {
    const pathname = channel.startsWith('@') ? `/@${encodeURIComponent(channel.slice(1))}` : `/channel/${channel}`;
    const response = await fetch(`https://www.youtube.com${pathname}`, { headers: PAGE_HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`YouTube page ${response.status}`);
    const page = await response.text();
    const id = page.match(/"externalId":"(UC[\w-]{22})"/)?.[1];
    const name = decode(page.match(/<meta property="og:title" content="([^"]+)"/)?.[1]);
    if (!id || !name) throw new Error('YouTube page had no channel details');
    const handle = parseChannel(page.match(/"vanityChannelUrl":"([^"]+)"/)?.[1]);
    return { id, login: handle ?? channel, display_name: name };
}

async function findChannel(input) {
    const channel = parseChannel(input);
    if (!channel) return { error: 'Give a YouTube @handle, or a channel link with the @handle or channel ID in it.' };
    const user = isConfigured() ? await lookUpWithKey(channel) : await lookUpPage(channel);
    return user ? { user } : { error: `There's no YouTube channel called ${channel}.` };
}

function parseFeed(xml) {
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, entry]) => {
        const get = (pattern) => decode(entry.match(pattern)?.[1]);
        return {
            id: get(/<yt:videoId>([^<]+)/),
            title: get(/<title>([^<]*)/),
            channelName: get(/<name>([^<]*)/),
            at: Date.parse(get(/<published>([^<]+)/)),
        };
    }).filter((video) => video.id && Number.isFinite(video.at));
}

async function readFeed(channelId, kind) {
    const response = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${FEEDS[kind]}${channelId.slice(2)}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`YouTube feed ${response.status}`);
    return parseFeed(await response.text());
}

async function broadcasts(ids) {
    const found = [];
    for (let i = 0; i < ids.length; i += PAGE_SIZE) {
        const { items = [] } = await api('/videos', { part: 'snippet,liveStreamingDetails', id: ids.slice(i, i + PAGE_SIZE).join(','), maxResults: PAGE_SIZE });
        found.push(...items);
    }
    return found.map((video) => ({
        id: video.id,
        channelId: video.snippet.channelId,
        channelName: video.snippet.channelTitle,
        title: video.snippet.title,
        at: Date.parse(video.liveStreamingDetails?.actualStartTime),
        live: video.snippet.liveBroadcastContent === 'live',
        over: video.snippet.liveBroadcastContent === 'none',
    }));
}

const channelUrl = (channelId) => `https://www.youtube.com/channel/${channelId}`;
const videoUrl = (videoId) => `https://www.youtube.com/watch?v=${videoId}`;

function videoMessage(video, { channelId, live = false }) {
    const url = video.id ? videoUrl(video.id) : channelUrl(channelId);
    const embed = new EmbedBuilder()
        .setColor(0xff0000)
        .setAuthor({ name: video.channelName.slice(0, 256), url: channelUrl(channelId) })
        .setTitle(video.title?.trim().slice(0, 256) || 'Untitled video')
        .setURL(url)
        .addFields({ name: live ? 'Started' : 'Posted', value: `<t:${Math.floor(video.at / 1000)}:R>`, inline: true });
    if (video.id) embed.setImage(`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`);
    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Watch').setURL(url),
    );
    return { embeds: [embed], components: [buttons] };
}

module.exports = { YouTubeError, isConfigured, requireKey, parseChannel, findChannel, readFeed, broadcasts, videoMessage, channelUrl, videoUrl };
