const { PermissionFlagsBits } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');

const NEEDS = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory];
const NUMBER = /^(?:\d{1,15}|\d{1,3}(?:,\d{3}){1,4})$/;
const SAME_TIME_MS = 2000;
const CATCH_UP_PAGES = 10;
const MILESTONES = { 50: '🎉', 69: '😏', 100: '💯', 250: '🎉', 420: '🍃', 500: '🔥', 666: '😈', 750: '🎉' };

const store = createGuildStore('counting.json', () => ({
    channelId: null,
    allowRepeats: false,
    count: 0,
    record: 0,
    lastUserId: null,
    lastMessageId: null,
    lastAt: 0,
}));

const queues = new Map();

function inOrder(guildId, task) {
    const run = (queues.get(guildId) ?? Promise.resolve()).then(task);
    const tail = run.catch(() => {});
    queues.set(guildId, tail);
    tail.then(() => { if (queues.get(guildId) === tail) queues.delete(guildId); });
    return run;
}

const format = (number) => number.toLocaleString('en-US');
const isNewer = (id, than) => !than || BigInt(id) > BigInt(than);

function parseNumber(content) {
    const text = String(content ?? '').trim();
    return NUMBER.test(text) ? Number(text.replaceAll(',', '')) : null;
}

function milestone(count) {
    if (MILESTONES[count]) return MILESTONES[count];
    return count >= 1000 && count % 1000 === 0 ? '🏆' : null;
}

function judge(data, { number, userId, messageId, at }) {
    if (!isNewer(messageId, data.lastMessageId)) return null;
    const repeated = !data.allowRepeats && data.lastUserId === userId;
    if (number === data.count + 1 && !repeated) {
        const newRecord = number > data.record;
        Object.assign(data, { count: number, record: Math.max(number, data.record), lastUserId: userId, lastMessageId: messageId, lastAt: at });
        return { type: 'counted', count: number, newRecord };
    }
    if (!data.count) return null;
    if (number === data.count && data.lastUserId !== userId && at - data.lastAt <= SAME_TIME_MS) return { type: 'tie' };
    const result = { type: 'ruined', reached: data.count, record: data.record, repeated: repeated && number === data.count + 1 };
    Object.assign(data, { count: 0, lastUserId: null, lastMessageId: messageId, lastAt: at });
    return result;
}

async function respond(message, result) {
    const react = (emoji) => message.react(emoji).catch(() => {});
    const reply = (content) => message.reply({ content, allowedMentions: { parse: [], repliedUser: false } })
        .catch((error) => console.error('[counting] couldn\'t reply:', error.message));

    if (result.type === 'counted') {
        await react('✅');
        const emoji = milestone(result.count);
        if (!emoji) return;
        await react(emoji);
        await reply(`${emoji} **${format(result.count)}!** ${result.newRecord ? 'That\'s a new server record. Keep going!' : 'Keep going!'}`);
    } else if (result.type === 'ruined') {
        await react('❌');
        const why = result.repeated ? 'You can\'t count twice in a row.' : `The next number was **${format(result.reached + 1)}**.`;
        await reply(`❌ ${message.author} ruined it at **${format(result.reached)}**! ${why} Start again from **1**.\n-# Server record: ${format(result.record)}`);
    }
}

async function count(message) {
    const number = parseNumber(message.content);
    if (number === null) return;
    const config = await store.get(message.guild.id);
    if (config.channelId !== message.channelId) return;
    let result = null;
    await store.update(message.guild.id, (data) => {
        if (data.channelId !== message.channelId) return;
        result = judge(data, { number, userId: message.author.id, messageId: message.id, at: message.createdTimestamp });
    });
    if (result) respond(message, result).catch(console.error);
}

async function handleCountingMessage(message) {
    if (!message.guild || message.author.bot || message.system || parseNumber(message.content) === null) return;
    await inOrder(message.guild.id, () => count(message));
}

async function catchUp(guild) {
    const { channelId, lastMessageId } = await store.get(guild.id);
    const channel = channelId && lastMessageId ? guild.channels.cache.get(channelId) : null;
    if (!channel?.permissionsFor(guild.members.me)?.has(NEEDS)) return;
    let after = lastMessageId;
    for (let i = 0; i < CATCH_UP_PAGES; i++) {
        const page = await channel.messages.fetch({ after, limit: 100, cache: false });
        const messages = [...page.values()].sort((a, b) => (isNewer(a.id, b.id) ? 1 : -1));
        for (const message of messages) if (!message.author.bot && !message.system) await count(message);
        if (messages.length < 100) return;
        after = messages[messages.length - 1].id;
    }
}

async function remindOfCount(guildId, messageId, channel, change) {
    await inOrder(guildId, async () => {
        const { channelId, count: current, lastMessageId, lastUserId } = await store.get(guildId);
        if (!current || channelId !== channel?.id || lastMessageId !== messageId) return;
        await channel.send({
            content: `<@${lastUserId}> ${change} their number. It was **${format(current)}**, so the next one is **${format(current + 1)}**.`,
            allowedMentions: { parse: [] },
        });
    });
}

function registerCountingEvents(client) {
    const report = (error) => console.error('[counting]', error);
    client.on('messageDelete', (message) => {
        if (message.guildId) remindOfCount(message.guildId, message.id, message.channel, 'deleted').catch(report);
    });
    client.on('messageUpdate', (oldMessage, message) => {
        if (!message.guildId || typeof message.content !== 'string' || oldMessage.content === message.content) return;
        store.get(message.guildId).then((config) => {
            if (config.lastMessageId === message.id && parseNumber(message.content) !== config.count) return remindOfCount(message.guildId, message.id, message.channel, 'edited');
            return null;
        }).catch(report);
    });
    for (const guild of client.guilds.cache.values()) inOrder(guild.id, () => catchUp(guild)).catch(report);
}

function configure(guildId, changes) {
    return inOrder(guildId, () => store.update(guildId, (data) => {
        const moved = 'channelId' in changes && changes.channelId !== data.channelId;
        Object.assign(data, changes);
        if (moved) Object.assign(data, { count: 0, lastUserId: null, lastMessageId: null, lastAt: 0 });
    }));
}

module.exports = { NEEDS, store, format, parseNumber, milestone, judge, handleCountingMessage, registerCountingEvents, configure };
