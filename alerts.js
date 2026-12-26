const { PermissionFlagsBits, escapeMarkdown } = require('discord.js');
const { sql } = require('./db');
const twitch = require('./social/twitch');
const youtube = require('./social/youtube');
const soundcloud = require('./social/soundcloud');

const TWITCH_POLL_MS = 60 * 1000;
const YOUTUBE_POLL_MS = 5 * 60 * 1000;
const SOUNDCLOUD_POLL_MS = 15 * 60 * 1000;
const FEEDS_AT_ONCE = 5;
const YTDLP_AT_ONCE = 2;
const MAX_SEEN_TRACKS = 30;
const MAX_VIDEO_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_POSTS_PER_CHECK = 3;
const MAX_ALERTS = 25;
const MAX_MESSAGE_LENGTH = 1000;
const PLACEHOLDERS = '{creator} {title} {category} {link} {role} {server}';
const NEEDS = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];

function twitchPost(stream, user = null) {
    return {
        id: stream.id,
        name: stream.user_name,
        login: stream.user_login,
        title: stream.title?.trim() || 'Untitled stream',
        category: stream.game_name || 'None',
        link: `https://twitch.tv/${stream.user_login}`,
        ...twitch.liveMessage(stream, user),
    };
}

function youtubePost(video, channelId, live) {
    return {
        id: video.id,
        at: video.at,
        name: video.channelName,
        title: video.title?.trim() || 'Untitled video',
        category: '',
        link: video.id ? youtube.videoUrl(video.id) : youtube.channelUrl(channelId),
        ...youtube.videoMessage(video, { channelId, live }),
    };
}

function soundcloudPost(track, artist) {
    return {
        name: artist.name,
        title: track.title?.trim() || 'Untitled track',
        category: track.genre || '',
        link: track.url,
        ...soundcloud.trackMessage(track, artist),
    };
}

const youtubeSample = (live) => (alert) => youtubePost(
    { channelName: alert.creator_name, title: live ? 'Example stream title' : 'Example video title', at: Date.now() },
    alert.creator_id,
    live,
);

const TYPES = {
    twitch: {
        label: 'Twitch streams',
        when: 'goes live on Twitch',
        defaultMessage: '{role} **{creator}** is live on Twitch!',
        parse: twitch.parseLogin,
        find: twitch.findUser,
        current: async (user) => (await twitch.liveStreams([user.id]))[0]?.id ?? null,
        url: (alert) => `https://twitch.tv/${alert.creator_login}`,
        sample: (alert) => twitchPost({
            user_name: alert.creator_name,
            user_login: alert.creator_login,
            title: 'Example stream title',
            game_name: 'Just Chatting',
            started_at: new Date().toISOString(),
        }),
    },
    youtube: {
        label: 'YouTube videos',
        when: 'posts a video on YouTube',
        defaultMessage: '{role} **{creator}** posted a new video!',
        parse: youtube.parseChannel,
        find: youtube.findChannel,
        url: (alert) => youtube.channelUrl(alert.creator_id),
        sample: youtubeSample(false),
    },
    youtube_live: {
        label: 'YouTube streams',
        when: 'goes live on YouTube',
        defaultMessage: '{role} **{creator}** is live on YouTube!',
        parse: youtube.parseChannel,
        find: async (input) => {
            youtube.requireKey();
            return youtube.findChannel(input);
        },
        url: (alert) => youtube.channelUrl(alert.creator_id),
        sample: youtubeSample(true),
    },
    soundcloud: {
        label: 'SoundCloud tracks',
        when: 'posts a track on SoundCloud',
        defaultMessage: '{role} **{creator}** posted a new track!',
        parse: soundcloud.parseArtist,
        find: soundcloud.findArtist,
        current: async (user) => user.tracks.map((track) => track.id).join(','),
        url: (alert) => soundcloud.artistUrl(alert.creator_login),
        sample: (alert) => soundcloudPost(
            { title: 'Example track title', genre: 'Electronic', duration: 200, url: soundcloud.artistUrl(alert.creator_login) },
            { name: alert.creator_name, login: alert.creator_login },
        ),
    },
};

const isSetupError = (error) => [twitch.TwitchError, youtube.YouTubeError, soundcloud.SoundCloudError].some((type) => error instanceof type);

async function initAlertsDB() {
    await sql`
        CREATE TABLE IF NOT EXISTS creator_alerts (
            id SERIAL PRIMARY KEY,
            guild_id TEXT NOT NULL,
            channel_id TEXT NOT NULL,
            role_id TEXT,
            platform TEXT NOT NULL,
            creator_id TEXT NOT NULL,
            creator_login TEXT NOT NULL,
            creator_name TEXT NOT NULL,
            last_item_id TEXT,
            created_at BIGINT NOT NULL,
            UNIQUE (guild_id, platform, creator_id)
        )
    `;
    await sql`
        ALTER TABLE creator_alerts
        ADD COLUMN IF NOT EXISTS message TEXT,
        ADD COLUMN IF NOT EXISTS show_embed BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS last_item_at BIGINT
    `;
}

async function listAlerts(guildId) {
    return sql`
        SELECT id, guild_id, channel_id, role_id, platform, creator_id, creator_login, creator_name, message, show_embed, last_item_id, last_item_at
        FROM creator_alerts WHERE guild_id = ${guildId} ORDER BY LOWER(creator_name), platform
    `;
}

async function alertsFor(client, platform) {
    const rows = await sql`
        SELECT id, guild_id, channel_id, role_id, platform, creator_id, creator_login, creator_name, message, show_embed, last_item_id, last_item_at
        FROM creator_alerts WHERE platform = ${platform}
    `;
    return rows.filter((alert) => channelFor(client, alert));
}

async function upsertAlert(db, guildId, { type, user, channelId, roleId, message, showEmbed, lastItemId = null }) {
    const now = Date.now();
    await db`
        INSERT INTO creator_alerts (guild_id, channel_id, role_id, platform, creator_id, creator_login, creator_name, message, show_embed, last_item_id, last_item_at, created_at)
        VALUES (${guildId}, ${channelId}, ${roleId}, ${type}, ${user.id}, ${user.login}, ${user.display_name}, ${message}, ${showEmbed}, ${lastItemId}, ${now}, ${now})
        ON CONFLICT (guild_id, platform, creator_id) DO UPDATE
        SET channel_id = EXCLUDED.channel_id,
            role_id = EXCLUDED.role_id,
            message = EXCLUDED.message,
            show_embed = EXCLUDED.show_embed,
            creator_login = EXCLUDED.creator_login,
            creator_name = EXCLUDED.creator_name
    `;
}

async function addAlert({ guildId, type, creator, channelId, roleId = null, message, showEmbed }) {
    const source = TYPES[type];
    const found = await source.find(creator);
    if (found.error) return found;
    const { user } = found;

    const existing = await listAlerts(guildId);
    const current = existing.find((alert) => alert.platform === type && alert.creator_id === user.id);
    if (!current && existing.length >= MAX_ALERTS) {
        return { error: `You can have up to ${MAX_ALERTS} alerts. Remove one with \`/alerts remove\` first.` };
    }

    const lastItemId = await source.current?.(user) ?? null;
    await upsertAlert(sql, guildId, {
        type,
        user,
        channelId,
        roleId,
        message: message ?? current?.message ?? null,
        showEmbed: showEmbed ?? current?.show_embed ?? true,
        lastItemId,
    });
    return { name: user.display_name, updated: Boolean(current), live: type === 'twitch' && Boolean(lastItemId) };
}

function matches(alert, type, creator) {
    const key = TYPES[type].parse(creator);
    return alert.platform === type && key !== null && [alert.creator_login, alert.creator_id].includes(key);
}

async function replaceAlerts(guildId, items) {
    const existing = await listAlerts(guildId);
    const known = new Set(existing.map((alert) => `${alert.platform}:${alert.creator_id}`));
    const targets = new Map();

    await inBatches(items, YTDLP_AT_ONCE, async (item) => {
        const saved = existing.find((alert) => matches(alert, item.type, item.creator));
        item.found = saved
            ? { user: { id: saved.creator_id, login: saved.creator_login, display_name: saved.creator_name } }
            : await TYPES[item.type].find(item.creator);
    });
    for (const { found, ...item } of items) {
        if (found.error) return found;
        const key = `${item.type}:${found.user.id}`;
        if (targets.has(key)) return { error: `${found.user.display_name} is in the list twice for ${TYPES[item.type].label}.` };
        targets.set(key, { ...item, user: found.user });
    }
    await inBatches([...targets].filter(([key]) => !known.has(key)), FEEDS_AT_ONCE, async ([, target]) => {
        target.lastItemId = await TYPES[target.type].current?.(target.user) ?? null;
    });

    await sql.begin(async (tx) => {
        for (const alert of existing) {
            if (!targets.has(`${alert.platform}:${alert.creator_id}`)) await tx`DELETE FROM creator_alerts WHERE id = ${alert.id}`;
        }
        for (const target of targets.values()) await upsertAlert(tx, guildId, target);
    });
    return {};
}

async function findAlert(guildId, input) {
    const alerts = await listAlerts(guildId);
    const text = String(input ?? '').trim();
    const picked = alerts.find((alert) => `alert:${alert.id}` === text);
    if (picked) return { alert: picked };
    const found = alerts.filter((alert) => matches(alert, alert.platform, text) || alert.creator_name.toLowerCase() === text.toLowerCase());
    if (!found.length) return { error: 'There\'s no alert for that creator. See them all with `/alerts list`.' };
    if (found.length > 1) return { error: 'There\'s more than one alert for that creator. Pick one from the suggestions while you type.' };
    return { alert: found[0] };
}

async function setAlertMessage(alert, { message = alert.message, showEmbed = alert.show_embed }) {
    const updated = await sql`
        UPDATE creator_alerts SET message = ${message}, show_embed = ${showEmbed}
        WHERE id = ${alert.id}
        RETURNING id
    `;
    return updated.length ? { ...alert, message, show_embed: showEmbed } : null;
}

async function removeAlert(alert) {
    await sql`DELETE FROM creator_alerts WHERE id = ${alert.id}`;
}

function pingProblem(channel, role, member) {
    if (!role || role.mentionable) return null;
    if (!channel.permissionsFor(member)?.has(PermissionFlagsBits.MentionEveryone)) return 'member';
    if (!channel.permissionsFor(channel.guild.members.me)?.has(PermissionFlagsBits.MentionEveryone)) return 'bot';
    return null;
}

function pingFor(alert) {
    if (!alert.role_id) return { text: '', allowedMentions: { parse: [] } };
    if (alert.role_id === alert.guild_id) return { text: '@everyone', allowedMentions: { parse: ['everyone'] } };
    return { text: `<@&${alert.role_id}>`, allowedMentions: { roles: [alert.role_id] } };
}

function buildAlert(alert, post, serverName = '') {
    const ping = pingFor(alert);
    const { defaultMessage } = TYPES[alert.platform];
    const values = {
        '{role}': ping.text,
        '{creator}': escapeMarkdown(post.name),
        '{streamer}': escapeMarkdown(post.name),
        '{title}': escapeMarkdown(post.title),
        '{category}': escapeMarkdown(post.category),
        '{link}': post.link,
        '{server}': escapeMarkdown(serverName),
    };
    const fill = (text) => text.replace(/\{[a-z]+\}/gi, (token) => values[token.toLowerCase()] ?? token).trim();
    const template = alert.message || defaultMessage;
    const text = fill(/\{role\}/i.test(template) ? template : `{role} ${template}`) || fill(defaultMessage);
    return {
        content: text.length > 2000 ? `${text.slice(0, 1999)}…` : text,
        embeds: alert.show_embed ? post.embeds : [],
        components: post.components,
        allowedMentions: ping.allowedMentions,
    };
}

const previewAlert = (alert, serverName) => buildAlert(alert, TYPES[alert.platform].sample(alert), serverName);

function channelFor(client, alert) {
    const guild = client.guilds.cache.get(alert.guild_id);
    if (!guild || guild.available === false) return null;
    return guild.channels.cache.get(alert.channel_id) ?? null;
}

async function inBatches(items, size, task) {
    for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(task));
}

async function claim(alert, post) {
    if (post.at === undefined) {
        return sql`
            UPDATE creator_alerts SET last_item_id = ${post.id}, creator_name = ${post.name}, creator_login = ${post.login}
            WHERE id = ${alert.id} AND last_item_id IS DISTINCT FROM ${post.id}
            RETURNING id
        `;
    }
    return sql`
        UPDATE creator_alerts SET last_item_id = ${post.id}, last_item_at = ${post.at}, creator_name = ${post.name}
        WHERE id = ${alert.id} AND (last_item_at IS NULL OR last_item_at < ${post.at})
        RETURNING id
    `;
}

async function announce(client, alert, posts, claimed) {
    const channel = channelFor(client, alert);
    if (!channel) return;
    try {
        if (!(await claimed()).length) return;
        for (const post of await posts()) await channel.send(buildAlert(alert, post, channel.guild.name));
    } catch (error) {
        console.error(`[alerts] couldn't post in ${alert.channel_id}:`, error.message);
    }
}

const announceOne = (client, alert, post) => announce(client, alert, () => [post], () => claim(alert, post));

const creatorIds = (alerts) => [...new Set(alerts.map((alert) => alert.creator_id))];

async function checkTwitch(client) {
    if (!twitch.isConfigured()) return;
    const alerts = await alertsFor(client, 'twitch');
    if (!alerts.length) return;

    const streams = new Map((await twitch.liveStreams(creatorIds(alerts))).map((stream) => [stream.user_id, stream]));
    const due = alerts.filter((alert) => {
        const stream = streams.get(alert.creator_id);
        return stream && stream.id !== alert.last_item_id;
    });
    if (!due.length) return;

    const users = await twitch.usersById(creatorIds(due)).catch(() => new Map());
    for (const alert of due) await announceOne(client, alert, twitchPost(streams.get(alert.creator_id), users.get(alert.creator_id)));
}

async function readFeeds(channelIds, kind) {
    const feeds = new Map();
    const problems = [];
    await inBatches(channelIds, FEEDS_AT_ONCE, async (id) => {
        try {
            feeds.set(id, await youtube.readFeed(id, kind));
        } catch (error) {
            problems.push(error.message);
        }
    });
    if (problems.length) console.error(`[alerts] couldn't read ${problems.length} of ${channelIds.length} YouTube feeds: ${problems[0]}`);
    return feeds;
}

const isNew = (alert, video) => video.at > Number(alert.last_item_at ?? 0);
const oldestFirst = (a, b) => a.at - b.at;

async function checkYouTubeVideos(client) {
    const alerts = await alertsFor(client, 'youtube');
    const feeds = await readFeeds(creatorIds(alerts), 'videos');
    const cutoff = Date.now() - MAX_VIDEO_AGE_MS;
    for (const alert of alerts) {
        const videos = (feeds.get(alert.creator_id) ?? [])
            .filter((video) => video.at > cutoff && isNew(alert, video))
            .sort(oldestFirst)
            .slice(-MAX_POSTS_PER_CHECK);
        for (const video of videos) await announceOne(client, alert, youtubePost(video, alert.creator_id, false));
    }
}

let finishedStreams = new Set();

async function checkYouTubeStreams(client) {
    if (!youtube.isConfigured()) return;
    const alerts = await alertsFor(client, 'youtube_live');
    if (!alerts.length) return;

    const feeds = await readFeeds(creatorIds(alerts), 'streams');
    const ids = [...new Set([...feeds.values()].flat().map((video) => video.id))];
    const streams = await youtube.broadcasts(ids.filter((id) => !finishedStreams.has(id)));
    finishedStreams = new Set([
        ...ids.filter((id) => finishedStreams.has(id)),
        ...streams.filter((stream) => stream.over).map((stream) => stream.id),
    ]);

    const live = streams.filter((stream) => stream.live && Number.isFinite(stream.at)).sort(oldestFirst);
    for (const alert of alerts) {
        for (const stream of live) {
            if (stream.channelId === alert.creator_id && isNew(alert, stream)) {
                await announceOne(client, alert, youtubePost(stream, alert.creator_id, true));
            }
        }
    }
}

function unseenTracks(tracks, seen) {
    if (!seen.length) return tracks;
    const newestSeen = tracks.findIndex((track) => seen.includes(track.id));
    return newestSeen === -1 ? [] : tracks.slice(0, newestSeen);
}

async function checkSoundCloud(client) {
    const alerts = await alertsFor(client, 'soundcloud');
    const ids = creatorIds(alerts);
    const problems = [];

    await inBatches(ids, YTDLP_AT_ONCE, async (id) => {
        let artist;
        try {
            artist = await soundcloud.latestTracks(id);
        } catch (error) {
            problems.push(error.message);
            return;
        }
        const details = new Map();
        for (const alert of alerts.filter((row) => row.creator_id === id)) {
            const seen = (alert.last_item_id ?? '').split(',').filter(Boolean);
            if (artist.tracks.every((track) => seen.includes(track.id))) continue;

            const name = artist.name || alert.creator_name;
            const login = soundcloud.parseArtist(artist.tracks[0].url) ?? alert.creator_login;
            const nextSeen = [...new Set([...artist.tracks.map((track) => track.id), ...seen])].slice(0, MAX_SEEN_TRACKS).join(',');
            const fresh = unseenTracks(artist.tracks, seen).slice(0, MAX_POSTS_PER_CHECK).reverse();
            await announce(client, alert, async () => {
                for (const track of fresh) if (!details.has(track.id)) details.set(track.id, await soundcloud.trackDetails(track));
                return fresh.map((track) => soundcloudPost(details.get(track.id), { name, login }));
            }, () => sql`
                UPDATE creator_alerts SET last_item_id = ${nextSeen}, creator_name = ${name}, creator_login = ${login}
                WHERE id = ${alert.id} AND last_item_id IS NOT DISTINCT FROM ${alert.last_item_id}
                RETURNING id
            `);
        }
    });
    if (problems.length) console.error(`[alerts] couldn't check ${problems.length} of ${ids.length} SoundCloud artists: ${problems[0]}`);
}

function repeat(name, check, everyMs) {
    let running = false;
    const tick = async () => {
        if (running) return;
        running = true;
        try {
            await check();
        } catch (error) {
            console.error(`[alerts] ${name}:`, error.message);
        } finally {
            running = false;
        }
    };
    tick();
    setInterval(tick, everyMs);
}

function startAlertLoop(client) {
    const report = (error) => console.error('[alerts]', error.message);

    client.on('channelDelete', (channel) => {
        if (channel.guild) sql`DELETE FROM creator_alerts WHERE channel_id = ${channel.id}`.catch(report);
    });
    client.on('roleDelete', (role) => {
        sql`UPDATE creator_alerts SET role_id = NULL WHERE role_id = ${role.id}`.catch(report);
    });
    client.on('guildDelete', (guild) => {
        if (guild.available !== false) sql`DELETE FROM creator_alerts WHERE guild_id = ${guild.id}`.catch(report);
    });

    repeat('Twitch', () => checkTwitch(client), TWITCH_POLL_MS);
    repeat('YouTube videos', () => checkYouTubeVideos(client), YOUTUBE_POLL_MS);
    repeat('YouTube streams', () => checkYouTubeStreams(client), YOUTUBE_POLL_MS);
    repeat('SoundCloud', () => checkSoundCloud(client), SOUNDCLOUD_POLL_MS);
}

module.exports = {
    TYPES,
    MAX_ALERTS,
    MAX_MESSAGE_LENGTH,
    NEEDS,
    PLACEHOLDERS,
    isSetupError,
    initAlertsDB,
    listAlerts,
    findAlert,
    addAlert,
    replaceAlerts,
    removeAlert,
    setAlertMessage,
    pingProblem,
    previewAlert,
    checkTwitch,
    checkYouTubeVideos,
    checkYouTubeStreams,
    checkSoundCloud,
    startAlertLoop,
};
