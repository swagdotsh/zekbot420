const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const TIMEOUT_MS = 10000;
const LOGIN = /^\w{3,25}$/;
const PAGE_SIZE = 100;
const ICON = 'https://static.twitchcdn.net/assets/favicon-32-e29e246c157142c94346.png';
const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

let token = null;

class TwitchError extends Error {}

async function appToken() {
    const { TWITCH_CLIENT_ID: id, TWITCH_CLIENT_SECRET: secret } = process.env;
    if (!id || !secret) throw new TwitchError('Twitch lookups need `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` in the bot\'s settings.');
    if (token && token.expires > Date.now() + 60000) return token.value;
    const response = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Twitch token ${response.status}`);
    const data = await response.json();
    token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
    return token.value;
}

async function helix(pathname, retry = true) {
    const response = await fetch(`https://api.twitch.tv/helix${pathname}`, {
        headers: { 'Client-Id': process.env.TWITCH_CLIENT_ID, Authorization: `Bearer ${await appToken()}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 401 && retry) {
        token = null;
        return helix(pathname, false);
    }
    if (!response.ok) throw new Error(`Twitch ${response.status}`);
    return response.json();
}

const isConfigured = () => Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET);

function parseLogin(input) {
    const text = String(input ?? '').trim().replace(/^@/, '');
    const login = (text.match(/twitch\.tv\/(\w{3,25})/i)?.[1] ?? text).toLowerCase();
    return LOGIN.test(login) ? login : null;
}

async function findUser(input) {
    const login = parseLogin(input);
    if (!login) return { error: 'Give a Twitch username or channel link.' };
    const user = (await helix(`/users?login=${login}`)).data?.[0];
    return user ? { user } : { error: `There's no Twitch channel called **${login}**.` };
}

async function fetchByIds(pathname, key, ids) {
    const found = [];
    for (let i = 0; i < ids.length; i += PAGE_SIZE) {
        const query = new URLSearchParams(ids.slice(i, i + PAGE_SIZE).map((id) => [key, id]));
        if (key === 'user_id') query.set('first', PAGE_SIZE);
        found.push(...((await helix(`${pathname}?${query}`)).data ?? []));
    }
    return found;
}

const liveStreams = (ids) => fetchByIds('/streams', 'user_id', ids);
const usersById = async (ids) => new Map((await fetchByIds('/users', 'id', ids)).map((user) => [user.id, user]));
const previewUrl = (stream) => `${stream.thumbnail_url.replace('{width}', '640').replace('{height}', '360')}?t=${Date.now()}`;

function liveMessage(stream, user) {
    const url = `https://twitch.tv/${stream.user_login}`;
    const embed = new EmbedBuilder()
        .setColor(0x9146ff)
        .setAuthor({ name: stream.user_name, iconURL: user?.profile_image_url || ICON, url })
        .setTitle(stream.title?.trim().slice(0, 256) || 'Untitled stream')
        .setURL(url)
        .addFields(
            { name: 'Category', value: stream.game_name || 'None', inline: true },
            { name: 'Started', value: `<t:${Math.floor(Date.parse(stream.started_at) / 1000)}:R>`, inline: true },
        );
    if (stream.thumbnail_url) embed.setImage(previewUrl(stream));
    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Watch').setURL(url),
    );
    return { embeds: [embed], components: [buttons] };
}

async function profile(input) {
    const { user, error } = await findUser(input);
    if (error) return { error };

    const [stream, channel, followers] = await Promise.all([
        helix(`/streams?user_id=${user.id}`).then((r) => r.data?.[0]).catch(() => null),
        helix(`/channels?broadcaster_id=${user.id}`).then((r) => r.data?.[0]).catch(() => null),
        helix(`/channels/followers?broadcaster_id=${user.id}&first=1`).then((r) => r.total).catch(() => null),
    ]);

    const url = `https://twitch.tv/${user.login}`;
    const embed = new EmbedBuilder()
        .setColor(stream ? 0xeb0400 : 0x9146ff)
        .setAuthor({ name: stream ? '🔴 Live on Twitch' : 'Twitch', iconURL: ICON })
        .setTitle(user.display_name)
        .setURL(url)
        .setThumbnail(user.profile_image_url)
        .setDescription(user.description?.trim() || '*No bio*');

    const fields = [];
    if (followers != null) fields.push({ name: 'Followers', value: COMPACT.format(followers), inline: true });
    if (user.broadcaster_type) fields.push({ name: 'Type', value: user.broadcaster_type === 'partner' ? '✅ Partner' : 'Affiliate', inline: true });
    fields.push({ name: 'Created', value: `<t:${Math.floor(Date.parse(user.created_at) / 1000)}:D>`, inline: true });

    if (stream) {
        fields.push(
            { name: 'Streaming', value: stream.title?.slice(0, 1024) || '*No title*' },
            { name: 'Category', value: stream.game_name || 'None', inline: true },
            { name: 'Viewers', value: COMPACT.format(stream.viewer_count), inline: true },
            { name: 'Started', value: `<t:${Math.floor(Date.parse(stream.started_at) / 1000)}:R>`, inline: true },
        );
        embed.setImage(previewUrl(stream));
    } else if (channel) {
        if (channel.title) fields.push({ name: 'Last stream title', value: channel.title.slice(0, 1024) });
        if (channel.game_name) fields.push({ name: 'Last category', value: channel.game_name, inline: true });
    }
    embed.addFields(fields);
    if (!stream && user.offline_image_url) embed.setImage(user.offline_image_url);

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(stream ? 'Watch' : 'Channel').setURL(url),
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Videos').setURL(`${url}/videos`),
    );
    return { embeds: [embed], components: [buttons] };
}

module.exports = { profile, findUser, parseLogin, liveStreams, usersById, liveMessage, isConfigured, TwitchError };
