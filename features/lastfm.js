const axios = require('axios');
const sharp = require('sharp');
const { sql } = require('../db');
const { getArtistImage } = require('../spotify');
const { fetchLimited } = require('../safeFetch');
const { ordinal } = require('./birthdays');

const API_URL = 'https://ws.audioscrobbler.com/2.0/';
const COLOR = 0xd51007;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ART_BYTES = 5 * 1024 * 1024;
const PLACEHOLDER_IMAGE = '2a96cbd8b46e442fc41c2b86b821562f';

const PERIOD_MAP = { week: '7day', month: '1month', year: '12month' };

const KINDS = {
    album: { label: 'Album', icon: '📀', top: 'user.getTopAlbums', root: 'topalbums', item: 'album', limit: 200 },
    artist: { label: 'Artist', icon: '👤', top: 'user.getTopArtists', root: 'topartists', item: 'artist', limit: 200 },
    track: { label: 'Track', icon: '📈', top: 'user.getTopTracks', root: 'toptracks', item: 'track', limit: 500 },
};

class MissingApiKeyError extends Error {
    constructor() {
        super('Missing `LASTFM_API_KEY` in the bot environment.');
    }
}

async function api(method, params) {
    const apiKey = process.env.LASTFM_API_KEY;
    if (!apiKey) throw new MissingApiKeyError();
    const { data } = await axios.get(API_URL, { params: { method, api_key: apiKey, format: 'json', ...params }, timeout: 15000 });
    return data;
}

const asList = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const lower = (value) => String(value ?? '').toLowerCase();
const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
const playsText = (n) => (typeof n === 'number' && Number.isFinite(n) ? plural(n, 'play') : '— plays');

function pickImage(images, sizes) {
    for (const size of sizes) {
        const url = asList(images).find((img) => img?.size === size)?.['#text'];
        if (url) return url;
    }
    return null;
}

const LINK_CACHE_MS = 10 * 60 * 1000;
const linkCache = new Map();

async function linkedUsername(discordId) {
    const hit = linkCache.get(discordId);
    if (hit && Date.now() - hit.at < LINK_CACHE_MS) return hit.username;
    const rows = await sql`SELECT lastfm_username FROM lastfm_connections WHERE discord_id = ${discordId}`;
    const username = rows[0]?.lastfm_username ?? null;
    if (username) linkCache.set(discordId, { username, at: Date.now() });
    else linkCache.delete(discordId);
    return username;
}

function forgetLinkedUsername(discordId) {
    linkCache.delete(discordId);
}

async function resolveUsername(explicit, discordId) {
    return explicit || linkedUsername(discordId);
}

async function recentTrack(username) {
    const data = await api('user.getRecentTracks', { user: username, limit: 1 });
    const raw = asList(data?.recenttracks?.track)[0] ?? null;
    return {
        raw,
        track: raw?.name || null,
        artist: raw?.artist?.['#text'] || null,
        album: raw?.album?.['#text'] || null,
        nowPlaying: raw?.['@attr']?.nowplaying === 'true',
    };
}

async function topList(kind, { username, period, limit }) {
    const spec = KINDS[kind];
    const data = await api(spec.top, { user: username, period, limit: limit ?? spec.limit });
    return asList(data?.[spec.root]?.[spec.item]);
}

async function playsInPeriod(kind, { username, artist, name, period }) {
    const list = await topList(kind, { username, period });
    const match = list.find((entry) => kind === 'artist'
        ? lower(entry?.name) === lower(artist)
        : lower(entry?.name) === lower(name) && lower(entry?.artist?.name) === lower(artist));
    const plays = Number(match?.playcount ?? 0);
    return Number.isFinite(plays) ? plays : 0;
}

async function trackPlaysSince(username, { artist, name }, sinceMs) {
    const data = await api('user.getTrackScrobbles', { user: username, artist, track: name, limit: 200 });
    return asList(data?.trackscrobbles?.track).filter((entry) => Number(entry?.date?.uts) * 1000 >= sinceMs).length;
}

const parsePlays = (raw) => (raw !== undefined && raw !== null && raw !== '' ? Number(raw) : null);

async function itemInfo(kind, { username, artist, name }) {
    if (kind === 'album') {
        const a = (await api('album.getInfo', { username, artist, album: name }))?.album;
        return {
            url: a?.url || null,
            title: a?.name || name,
            description: `by **${a?.artist || artist}**`,
            allTimePlays: parsePlays(a?.userplaycount),
            thumbnailUrl: pickImage(a?.image, ['medium', 'small', 'large']),
        };
    }
    if (kind === 'track') {
        const t = (await api('track.getInfo', { username, artist, track: name }))?.track;
        const albumName = t?.album?.title || null;
        const loved = t?.userloved;
        return {
            url: t?.url || null,
            title: t?.name || name,
            description: `by **${t?.artist?.name || artist}**${albumName ? ` • *${albumName}*` : ''}`,
            allTimePlays: parsePlays(t?.userplaycount),
            thumbnailUrl: pickImage(t?.album?.image, ['medium', 'small', 'large']),
            loved: loved === '1' || loved === 1 || loved === true,
        };
    }
    const a = (await api('artist.getInfo', { username, artist }))?.artist;
    const lastFmImage = pickImage(a?.image, ['medium', 'small', 'large']);
    const spotifyImage = await getArtistImage(a?.name || artist).catch(() => null);
    return {
        url: a?.url || null,
        title: a?.name || artist,
        description: '',
        allTimePlays: parsePlays(a?.stats?.userplaycount),
        thumbnailUrl: spotifyImage || (lastFmImage && !lastFmImage.includes(PLACEHOLDER_IMAGE) ? lastFmImage : null),
    };
}

async function resolveItem(kind, username, { artist, name }) {
    if (artist && (kind === 'artist' || name)) return { artist, name };
    const recent = await recentTrack(username);
    const resolved = { artist: recent.artist, name: kind === 'album' ? recent.album : recent.track };
    if (!resolved.artist || (kind !== 'artist' && !resolved.name)) {
        const what = kind === 'artist' ? 'currently playing artist' : `current ${kind}`;
        return { error: `I couldn't determine the ${what} for **${username}**.` };
    }
    return resolved;
}

async function playsEmbed(kind, username, given) {
    const item = await resolveItem(kind, username, given);
    if (item.error) return item;

    const [info, weekPlays, dayPlays] = await Promise.all([
        itemInfo(kind, { username, ...item }),
        playsInPeriod(kind, { username, ...item, period: '7day' }),
        kind === 'track' ? trackPlaysSince(username, item, Date.now() - DAY_MS).catch(() => undefined) : undefined,
    ]);

    const footer = [
        ...(kind === 'track' ? [info.loved ? '❤️ Loved track' : 'last.fm'] : []),
        `Last week: ${weekPlays.toLocaleString()}`,
        ...(dayPlays !== undefined ? [`Last day: ${dayPlays.toLocaleString()}`] : []),
        username,
    ].join(' • ');

    return {
        embeds: [{
            color: COLOR,
            author: { name: `${KINDS[kind].label} plays` },
            title: info.title,
            url: info.url || undefined,
            description: `${info.description ? `${info.description}\n` : ''}**All‑time:** ${playsText(info.allTimePlays)}`,
            thumbnail: info.thumbnailUrl ? { url: info.thumbnailUrl } : null,
            footer: { text: footer },
        }],
    };
}

async function topEmbed(kind, username, periodKey = 'week') {
    const key = PERIOD_MAP[periodKey] ? periodKey : 'week';
    const list = await topList(kind, { username, period: PERIOD_MAP[key], limit: 10 });
    const noun = `${kind}s`;
    if (!list.length) return { error: `No top ${noun} found for **${username}** (${key}).` };

    const lines = list.map((entry, i) => {
        const name = entry?.name || `Unknown ${kind}`;
        const title = entry?.url ? `[${name}](${entry.url})` : name;
        const by = kind === 'artist' ? '' : ` — *${entry?.artist?.name || 'Unknown artist'}*`;
        return `**${i + 1}.** ${title}${by} • **${playsText(Number(entry?.playcount ?? 0))}**`;
    });

    return {
        embeds: [{
            color: COLOR,
            author: { name: `${KINDS[kind].icon} Top ${KINDS[kind].label}s` },
            title: `${username} • ${key}`,
            description: lines.join('\n'),
            footer: { text: 'last.fm' },
        }],
    };
}

async function coverEmbed(username) {
    const recent = await recentTrack(username);
    if (!recent.raw) return { error: `No recent tracks found for **${username}**.` };
    const { track: song, artist, album } = recent;
    if (!artist || !album) return { error: `I couldn't determine the album for **${song || 'that track'}** (user: **${username}**).` };

    const info = (await api('album.getInfo', { artist, album }))?.album;
    const coverUrl = pickImage(info?.image, ['extralarge', 'mega', 'large', 'medium', 'small']);
    if (!coverUrl) return { error: `No album cover found for **${artist} — ${album}**.` };

    return {
        embeds: [{
            color: COLOR,
            author: { name: recent.nowPlaying ? '🎵 Album cover (Now Playing)' : 'Album cover (Last Played)' },
            title: `${artist} — ${album}`,
            url: info?.url || undefined,
            description: song ? `Track: **${song}**` : undefined,
            image: { url: coverUrl },
            footer: { text: `last.fm • ${username}` },
        }],
    };
}

const QUOTED = {
    1: /^"([^"]+)"\s*(.*)$/,
    2: /^"([^"]+)"\s*"([^"]+)"\s*(.*)$/,
};

function parseQuoted(args, count) {
    const match = (args || []).join(' ').trim().match(QUOTED[count]);
    if (!match) return null;
    const parts = match.slice(1, count + 1).map((part) => part.trim() || null);
    const rest = (match[count + 1] || '').trim();
    return { parts, username: rest ? rest.split(/\s+/)[0] : null };
}

async function coverColor(url) {
    if (!url) return COLOR;
    try {
        const data = await fetchLimited(url, { maxBytes: MAX_ART_BYTES, timeoutMs: 10000 });
        const { data: pixels } = await sharp(data).resize(1, 1, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        return (pixels[0] << 16) | (pixels[1] << 8) | pixels[2];
    } catch (err) {
        console.log('Error fetching album art color:', err.message);
        return COLOR;
    }
}

function trackKey(track) {
    const name = lower(track?.name).trim();
    const artist = lower(track?.artist?.['#text'] ?? track?.artist?.name).trim();
    return name || artist ? `${name}\u0000${artist}` : null;
}

function playStreak(tracks) {
    const first = trackKey(tracks[0]);
    if (!first) return 0;
    const end = tracks.findIndex((track) => trackKey(track) !== first);
    return end === -1 ? tracks.length : end;
}

async function trackStats(username, artist, track) {
    try {
        const info = (await api('track.getInfo', { username, artist: artist || '', track: track || '' }))?.track;
        const loved = info?.userloved;
        return { playCount: parsePlays(info?.userplaycount), loved: loved === '1' || loved === 1 || loved === true };
    } catch (err) {
        console.log('Error fetching track info:', err.response?.data || err.message);
        return { playCount: null, loved: false };
    }
}

async function nowPlayingEmbed(username, { member, user }) {
    const t0 = Date.now();
    const tracks = asList((await api('user.getRecentTracks', { user: username, limit: 50 }))?.recenttracks?.track);
    const tRecent = Date.now() - t0;
    const track = tracks[0];
    if (!track) return { error: `No recent tracks found for **${username}**.` };

    const song = track.name;
    const artist = track.artist?.['#text'];
    const album = track.album?.['#text'];
    const albumArt = track.image?.[3]?.['#text'] || track.image?.at?.(-1)?.['#text'] || null;
    const t1 = Date.now();
    const timed = (p) => p.then((v) => [v, Date.now() - t1]);
    const [[color, tColor], [stats, tStats]] = await Promise.all([timed(coverColor(albumArt)), timed(trackStats(username, artist, song))]);
    console.log(`[np timing] ${username}: recentTracks=${tRecent}ms coverColor=${tColor}ms trackInfo=${tStats}ms`);
    const streak = playStreak(tracks);

    const footer = [
        ...(stats.loved ? ['❤️ Loved track'] : []),
        ...(typeof stats.playCount === 'number' && Number.isFinite(stats.playCount) ? [`${plural(stats.playCount, 'track scrobble')}`] : []),
        ...(streak > 5 ? [`🔥 ${ordinal(streak)} in a row!`] : []),
    ].join(' • ');

    return {
        embeds: [{
            color,
            author: {
                name: `${track['@attr']?.nowplaying === 'true' ? 'Now playing' : 'Last played'} for ${member?.displayName || user.displayName || user.username}`,
                iconURL: user.displayAvatarURL({ extension: 'png', size: 128 }),
            },
            title: song || 'Unknown track',
            url: track.url || undefined,
            description: artist ? `**${artist}**${album ? ` • *${album}*` : ''}` : undefined,
            thumbnail: albumArt ? { url: albumArt } : undefined,
            footer: { text: footer || 'last.fm' },
        }],
    };
}

function parseArtistArgs(args) {
    const quoted = parseQuoted(args, 1);
    if (quoted) return { artist: quoted.parts[0], username: quoted.username };
    const words = (args || []).join(' ').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return { artist: null, username: null };
    if (words.length === 1) return { artist: words[0], username: null };
    return { artist: words.slice(0, -1).join(' '), username: words[words.length - 1] };
}

function parseTopArgs(args) {
    const first = lower(args[0]);
    if (PERIOD_MAP[first]) return { username: null, periodKey: first };
    if (args[0]) return { username: args[0], periodKey: PERIOD_MAP[lower(args[1])] ? lower(args[1]) : null };
    return { username: null, periodKey: null };
}

async function run(task, failureText) {
    try {
        return await task();
    } catch (err) {
        if (err instanceof MissingApiKeyError) return { error: err.message };
        console.log(err.response?.data || err.message);
        return { error: failureText };
    }
}

module.exports = {
    COLOR,
    PERIOD_MAP,
    api,
    pickImage,
    linkedUsername,
    forgetLinkedUsername,
    resolveUsername,
    recentTrack,
    topList,
    playsEmbed,
    topEmbed,
    coverEmbed,
    nowPlayingEmbed,
    run,
    parseQuoted,
    parseArtistArgs,
    parseTopArgs,
};
