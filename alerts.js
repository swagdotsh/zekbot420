const { PermissionFlagsBits, escapeMarkdown } = require('discord.js');
const { sql } = require('./db');
const twitch = require('./social/twitch');

const POLL_MS = 60 * 1000;
const MAX_ALERTS = 25;
const NEEDS = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];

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
}

async function listAlerts(guildId) {
    return sql`SELECT * FROM creator_alerts WHERE guild_id = ${guildId} ORDER BY LOWER(creator_name)`;
}

async function addTwitchAlert({ guildId, channelId, roleId = null, creator }) {
    const found = await twitch.findUser(creator);
    if (found.error) return found;
    const { user } = found;

    const existing = await listAlerts(guildId);
    const updated = existing.some((alert) => alert.platform === 'twitch' && alert.creator_id === user.id);
    if (!updated && existing.length >= MAX_ALERTS) {
        return { error: `You can have up to ${MAX_ALERTS} alerts. Remove one with \`/alerts remove\` first.` };
    }

    const [stream] = await twitch.liveStreams([user.id]);
    await sql`
        INSERT INTO creator_alerts (guild_id, channel_id, role_id, platform, creator_id, creator_login, creator_name, last_item_id, created_at)
        VALUES (${guildId}, ${channelId}, ${roleId}, 'twitch', ${user.id}, ${user.login}, ${user.display_name}, ${stream?.id ?? null}, ${Date.now()})
        ON CONFLICT (guild_id, platform, creator_id) DO UPDATE
        SET channel_id = EXCLUDED.channel_id,
            role_id = EXCLUDED.role_id,
            creator_login = EXCLUDED.creator_login,
            creator_name = EXCLUDED.creator_name
    `;
    return { name: user.display_name, updated, live: Boolean(stream) };
}

async function removeAlert(guildId, input) {
    const login = twitch.parseLogin(input);
    const alerts = await listAlerts(guildId);
    const alert = alerts.find((entry) => entry.creator_login === login);
    if (!alert) return null;
    await sql`DELETE FROM creator_alerts WHERE id = ${alert.id} AND guild_id = ${guildId}`;
    return alert;
}

function pingFor(alert) {
    if (!alert.role_id) return { text: '', allowedMentions: { parse: [] } };
    if (alert.role_id === alert.guild_id) return { text: '@everyone ', allowedMentions: { parse: ['everyone'] } };
    return { text: `<@&${alert.role_id}> `, allowedMentions: { roles: [alert.role_id] } };
}

function channelFor(client, alert) {
    const guild = client.guilds.cache.get(alert.guild_id);
    if (!guild || guild.available === false) return null;
    return guild.channels.cache.get(alert.channel_id) ?? null;
}

async function announce(channel, alert, stream, user) {
    const [claimed] = await sql`
        UPDATE creator_alerts
        SET last_item_id = ${stream.id}, creator_login = ${stream.user_login}, creator_name = ${stream.user_name}
        WHERE id = ${alert.id} AND last_item_id IS DISTINCT FROM ${stream.id}
        RETURNING *
    `;
    if (!claimed) return;
    const ping = pingFor(claimed);
    await channel.send({
        content: `${ping.text}**${escapeMarkdown(stream.user_name)}** is live on Twitch!`,
        ...twitch.liveMessage(stream, user),
        allowedMentions: ping.allowedMentions,
    });
}

async function checkTwitch(client) {
    if (!twitch.isConfigured()) return;
    const rows = await sql`SELECT * FROM creator_alerts WHERE platform = 'twitch'`;
    const alerts = rows.filter((alert) => channelFor(client, alert));
    if (!alerts.length) return;

    const streams = new Map((await twitch.liveStreams([...new Set(alerts.map((alert) => alert.creator_id))]))
        .map((stream) => [stream.user_id, stream]));
    const due = alerts.filter((alert) => {
        const stream = streams.get(alert.creator_id);
        return stream && stream.id !== alert.last_item_id;
    });
    if (!due.length) return;

    const users = await twitch.usersById([...new Set(due.map((alert) => alert.creator_id))]).catch(() => new Map());
    for (const alert of due) {
        const channel = channelFor(client, alert);
        if (!channel) continue;
        await announce(channel, alert, streams.get(alert.creator_id), users.get(alert.creator_id))
            .catch((error) => console.error(`[alerts] couldn't post in ${alert.channel_id}:`, error.message));
    }
}

function startAlertLoop(client) {
    let running = false;
    const report = (error) => console.error('[alerts]', error.message);

    const tick = async () => {
        if (running) return;
        running = true;
        try {
            await checkTwitch(client);
        } catch (error) {
            report(error);
        } finally {
            running = false;
        }
    };

    client.on('channelDelete', (channel) => {
        if (channel.guild) sql`DELETE FROM creator_alerts WHERE channel_id = ${channel.id}`.catch(report);
    });
    client.on('guildDelete', (guild) => {
        if (guild.available !== false) sql`DELETE FROM creator_alerts WHERE guild_id = ${guild.id}`.catch(report);
    });

    tick();
    setInterval(tick, POLL_MS);
}

module.exports = { initAlertsDB, listAlerts, addTwitchAlert, removeAlert, checkTwitch, startAlertLoop, MAX_ALERTS, NEEDS };
