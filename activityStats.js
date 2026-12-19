const { readJson, updateJson } = require('./jsonStore');
const { guildFile } = require('./paths');

const FLUSH_MS = 5 * 60 * 1000;
const RETAIN_DAYS = 120;
const DAY_MS = 24 * 60 * 60 * 1000;

const pending = new Map();
const voiceSessions = new Map();
let flushTimer = null;

const dayKey = (ts = Date.now()) => new Date(ts).toISOString().slice(0, 10);
const seenFile = (guildId) => guildFile(guildId, 'seen.json');
const statsFile = (guildId) => guildFile(guildId, 'stats.json');

function emptyDay() {
    return { messages: 0, voice: 0, reactions: 0, joins: 0, leaves: 0, members: null, users: {}, channels: {}, voiceChannels: {} };
}

function guildPending(guildId) {
    let entry = pending.get(guildId);
    if (!entry) {
        entry = { seen: {}, days: {} };
        pending.set(guildId, entry);
    }
    return entry;
}

function dayDelta(guildId, ts = Date.now()) {
    const entry = guildPending(guildId);
    const key = dayKey(ts);
    entry.days[key] ??= emptyDay();
    return entry.days[key];
}

function userDelta(day, userId) {
    day.users[userId] ??= { m: 0, v: 0, r: 0 };
    return day.users[userId];
}

function markSeen(guildId, userId, patch) {
    const entry = guildPending(guildId);
    entry.seen[userId] = { ...(entry.seen[userId] ?? {}), ...patch };
}

function recordMessage(message) {
    if (!message.guild || message.author.bot || message.system) return;
    const now = message.createdTimestamp || Date.now();
    const day = dayDelta(message.guild.id, now);
    day.messages++;
    userDelta(day, message.author.id).m++;
    const channelId = message.channel.isThread?.() ? message.channel.parentId ?? message.channelId : message.channelId;
    day.channels[channelId] = (day.channels[channelId] ?? 0) + 1;
    markSeen(message.guild.id, message.author.id, { m: now, mc: message.channelId });
}

function recordReaction(reaction, user) {
    const guild = reaction.message.guild;
    if (!guild || user.bot) return;
    const day = dayDelta(guild.id);
    day.reactions++;
    userDelta(day, user.id).r++;
}

function recordJoin(member) {
    if (member.user.bot) return;
    const day = dayDelta(member.guild.id);
    day.joins++;
    day.members = member.guild.memberCount;
}

function recordLeave(guild, user) {
    if (!guild || user?.bot) return;
    const day = dayDelta(guild.id);
    day.leaves++;
    day.members = guild.memberCount;
}

const sessionKey = (guildId, userId) => `${guildId}:${userId}`;

function addVoiceTime(guildId, userId, channelId, from, to) {
    let start = from;
    while (start < to) {
        const dayEnd = Math.min(to, Date.parse(`${dayKey(start)}T00:00:00.000Z`) + DAY_MS);
        const seconds = Math.round((dayEnd - start) / 1000);
        if (seconds > 0) {
            const day = dayDelta(guildId, start);
            day.voice += seconds;
            userDelta(day, userId).v += seconds;
            day.voiceChannels[channelId] = (day.voiceChannels[channelId] ?? 0) + seconds;
        }
        start = dayEnd;
    }
}

function countsAsVoice(state) {
    if (!state.channelId || state.member?.user.bot) return false;
    return state.channelId !== state.guild.afkChannelId;
}

function closeSession(guildId, userId, now = Date.now()) {
    const key = sessionKey(guildId, userId);
    const session = voiceSessions.get(key);
    if (!session) return;
    voiceSessions.delete(key);
    addVoiceTime(guildId, userId, session.channelId, session.since, now);
    markSeen(guildId, userId, { v: now, vc: session.channelId });
}

function recordVoiceState(oldState, newState) {
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;
    if (oldState.channelId === newState.channelId) return;
    const guildId = newState.guild.id;
    const now = Date.now();
    closeSession(guildId, member.id, now);
    if (countsAsVoice(newState)) {
        voiceSessions.set(sessionKey(guildId, member.id), { channelId: newState.channelId, since: now });
        markSeen(guildId, member.id, { v: now, vc: newState.channelId });
    }
}

function startSessions(client) {
    const now = Date.now();
    for (const guild of client.guilds.cache.values()) {
        for (const state of guild.voiceStates.cache.values()) {
            if (!countsAsVoice(state)) continue;
            voiceSessions.set(sessionKey(guild.id, state.id), { channelId: state.channelId, since: now });
        }
    }
}

function settleSessions(guildId, now = Date.now()) {
    for (const [key, session] of voiceSessions) {
        const [sessionGuild, userId] = key.split(':');
        if (guildId && sessionGuild !== guildId) continue;
        addVoiceTime(sessionGuild, userId, session.channelId, session.since, now);
        markSeen(sessionGuild, userId, { v: now, vc: session.channelId });
        session.since = now;
    }
}

function mergeDay(target, delta) {
    for (const key of ['messages', 'voice', 'reactions', 'joins', 'leaves']) target[key] = (target[key] ?? 0) + delta[key];
    if (delta.members !== null) target.members = delta.members;
    target.users ??= {};
    for (const [id, counts] of Object.entries(delta.users)) {
        const current = target.users[id] ?? { m: 0, v: 0, r: 0 };
        target.users[id] = { m: current.m + counts.m, v: current.v + counts.v, r: current.r + counts.r };
    }
    for (const field of ['channels', 'voiceChannels']) {
        target[field] ??= {};
        for (const [id, count] of Object.entries(delta[field])) target[field][id] = (target[field][id] ?? 0) + count;
    }
}

async function flushGuild(guildId, client) {
    settleSessions(guildId);
    const entry = pending.get(guildId);
    if (!entry) return;
    pending.delete(guildId);

    const guild = client?.guilds.cache.get(guildId);
    if (guild) {
        const today = entry.days[dayKey()] ??= emptyDay();
        today.members = guild.memberCount;
    }

    try {
        if (Object.keys(entry.seen).length) {
            await updateJson(seenFile(guildId), {}, (all) => {
                for (const [userId, patch] of Object.entries(entry.seen)) all[userId] = { ...(all[userId] ?? {}), ...patch };
                return all;
            });
        }
        if (Object.keys(entry.days).length) {
            const cutoff = dayKey(Date.now() - RETAIN_DAYS * DAY_MS);
            await updateJson(statsFile(guildId), { since: dayKey(), days: {} }, (stats) => {
                stats.days ??= {};
                stats.since ??= dayKey();
                for (const [key, delta] of Object.entries(entry.days)) {
                    stats.days[key] ??= emptyDay();
                    mergeDay(stats.days[key], delta);
                }
                for (const key of Object.keys(stats.days)) if (key < cutoff) delete stats.days[key];
                return stats;
            });
        }
    } catch (error) {
        const back = guildPending(guildId);
        for (const [userId, patch] of Object.entries(entry.seen)) back.seen[userId] = { ...patch, ...(back.seen[userId] ?? {}) };
        for (const [key, delta] of Object.entries(entry.days)) {
            back.days[key] ??= emptyDay();
            mergeDay(back.days[key], delta);
        }
        throw error;
    }
}

async function flushAll(client) {
    settleSessions(null);
    for (const guildId of [...pending.keys()]) {
        await flushGuild(guildId, client).catch((error) => console.error(`[activity] flush failed for ${guildId}:`, error));
    }
}

function startActivityTracking(client) {
    startSessions(client);
    flushTimer ??= setInterval(() => flushAll(client), FLUSH_MS);
    flushTimer.unref?.();
}

async function getSeen(guildId, userId, client) {
    await flushGuild(guildId, client);
    const all = await readJson(seenFile(guildId), {});
    return all[userId] ?? null;
}

async function getStats(guildId, client) {
    await flushGuild(guildId, client);
    const stats = await readJson(statsFile(guildId), null);
    return stats ?? { since: null, days: {} };
}

function lastDays(stats, count) {
    const out = [];
    const today = Date.parse(`${dayKey()}T00:00:00.000Z`);
    for (let i = count - 1; i >= 0; i--) {
        const key = dayKey(today - i * DAY_MS);
        out.push({ key, ...(stats.days[key] ?? emptyDay()) });
    }
    return out;
}

function currentVoiceSession(guildId, userId) {
    return voiceSessions.get(sessionKey(guildId, userId)) ?? null;
}

module.exports = {
    recordMessage,
    recordReaction,
    recordJoin,
    recordLeave,
    recordVoiceState,
    startActivityTracking,
    flushAll,
    getSeen,
    getStats,
    lastDays,
    currentVoiceSession,
    dayKey,
};
