const { execFile } = require('child_process');
const { promisify } = require('util');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const execFileAsync = promisify(execFile);

const YTDLP_BIN = process.env.YTDLP_PATH || 'yt-dlp';
const TIMEOUT_MS = 60 * 1000;
const TRACKS_TO_CHECK = 10;
const PREVIEW_SECONDS = 30;
const NAME = /^[\w-]{1,60}$/;

class SoundCloudError extends Error {}

async function ytDlp(args) {
    try {
        const { stdout } = await execFileAsync(YTDLP_BIN, ['--no-warnings', '-J', ...args], { timeout: TIMEOUT_MS, maxBuffer: 10 * 1024 * 1024 });
        return JSON.parse(stdout);
    } catch (error) {
        if (error.code === 'ENOENT') throw new SoundCloudError('SoundCloud alerts need `yt-dlp` installed where the bot runs.');
        const reason = String(error.stderr ?? '').trim().split('\n').at(-1) || (error.killed ? 'yt-dlp took too long' : 'yt-dlp failed');
        throw Object.assign(new Error(reason.slice(0, 300)), { notFound: /HTTP Error 404/.test(reason) });
    }
}

function parseArtist(input) {
    const text = String(input ?? '').trim();
    const name = text.match(/^(?:https?:\/\/)?(?:www\.|m\.)?soundcloud\.com\/([\w-]+)/i)?.[1] ?? text.replace(/^@/, '');
    return NAME.test(name) ? name.toLowerCase() : null;
}

async function readTracks(url) {
    const list = await ytDlp(['--flat-playlist', '--playlist-end', String(TRACKS_TO_CHECK), '--', url]);
    return {
        id: list.id,
        name: list.title?.replace(/ \(Tracks\)$/, ''),
        tracks: (list.entries ?? []).filter((track) => track?.id && track.url).map(({ id, title, url: link }) => ({ id: String(id), title, url: link })),
    };
}

const latestTracks = (artistId) => readTracks(`https://api.soundcloud.com/users/${artistId}`);

async function findArtist(input) {
    const login = parseArtist(input);
    if (!login) return { error: 'Give a SoundCloud profile link, or the name at the end of it.' };
    try {
        const { id, name, tracks } = await readTracks(`https://soundcloud.com/${login}/tracks`);
        return { user: { id, login, display_name: name || login, tracks } };
    } catch (error) {
        if (error.notFound) return { error: `There's no SoundCloud profile called ${login}.` };
        throw error;
    }
}

async function trackDetails(track) {
    const info = await ytDlp(['--no-playlist', '--ignore-no-formats-error', '--', track.url]).catch(() => ({}));
    return { ...track, title: info.title || track.title, genre: info.genre, duration: info.duration, artwork: info.thumbnail };
}

const artistUrl = (login) => `https://soundcloud.com/${login}`;

function formatLength(seconds) {
    const total = Math.round(seconds);
    const parts = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
    if (!parts[0]) parts.shift();
    return parts.map((part, index) => (index ? String(part).padStart(2, '0') : part)).join(':');
}

function trackMessage(track, artist) {
    const embed = new EmbedBuilder()
        .setColor(0xff5500)
        .setAuthor({ name: artist.name.slice(0, 256), url: artistUrl(artist.login) })
        .setTitle(track.title?.trim().slice(0, 256) || 'Untitled track')
        .setURL(track.url);
    if (track.genre) embed.addFields({ name: 'Genre', value: track.genre.slice(0, 1024), inline: true });
    if (track.duration > PREVIEW_SECONDS) embed.addFields({ name: 'Length', value: formatLength(track.duration), inline: true });
    if (track.artwork) embed.setThumbnail(track.artwork);
    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Listen').setURL(track.url),
    );
    return { embeds: [embed], components: [buttons] };
}

module.exports = { SoundCloudError, parseArtist, findArtist, latestTracks, trackDetails, trackMessage, artistUrl };
