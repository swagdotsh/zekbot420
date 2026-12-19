const { PermissionFlagsBits } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');

const MAX_RESPONSES = 50;
const COOLDOWN_MS = 5 * 1000;
const MATCH_TYPES = { exact: 'is exactly', contains: 'contains', starts: 'starts with', word: 'has the word' };

const store = createGuildStore('autoresponder.json', () => ({ responses: [] }));
const cooldowns = new Map();

const normalize = (text) => String(text ?? '').toLowerCase().normalize('NFKC').trim();
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function matches(entry, content) {
    const text = normalize(content);
    const trigger = normalize(entry.trigger);
    if (!trigger) return false;
    if (entry.match === 'exact') return text === trigger;
    if (entry.match === 'starts') return text.startsWith(trigger);
    if (entry.match === 'word') return new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegex(trigger)}($|[^\\p{L}\\p{N}])`, 'u').test(text);
    return text.includes(trigger);
}

function fill(text, message) {
    const values = {
        '{user}': `${message.author}`,
        '{username}': message.author.username,
        '{displayname}': message.member?.displayName ?? message.author.username,
        '{server}': message.guild.name,
        '{channel}': `${message.channel}`,
        '{membercount}': message.guild.memberCount.toLocaleString('en-US'),
    };
    return text.replace(/\{[a-z]+\}/gi, (token) => values[token.toLowerCase()] ?? token);
}

async function handleAutoresponse(message) {
    if (!message.guild || message.author.bot || !message.content) return;
    const config = await store.get(message.guild.id);
    if (!config.responses.length) return;

    const entry = config.responses.find((r) => matches(r, message.content)
        && (!r.channels?.length || r.channels.includes(message.channelId) || r.channels.includes(message.channel.parentId)));
    if (!entry) return;

    const key = `${message.channelId}:${entry.trigger}`;
    const now = Date.now();
    if (now - (cooldowns.get(key) ?? 0) < COOLDOWN_MS) return;
    cooldowns.set(key, now);
    setTimeout(() => { if (cooldowns.get(key) === now) cooldowns.delete(key); }, COOLDOWN_MS).unref?.();

    const perms = message.channel.permissionsFor?.(message.guild.members.me);
    if (perms && !perms.has(PermissionFlagsBits.SendMessages)) return;

    if (entry.react) await message.react(entry.react).catch(() => {});
    if (!entry.response) return;
    const payload = { content: fill(entry.response, message).slice(0, 2000), allowedMentions: { users: [message.author.id], repliedUser: entry.reply } };
    if (entry.reply) await message.reply(payload).catch(() => {});
    else await message.channel.send(payload).catch(() => {});
    if (entry.deleteTrigger && perms?.has(PermissionFlagsBits.ManageMessages)) await message.delete().catch(() => {});
}

module.exports = { store, MAX_RESPONSES, MATCH_TYPES, matches, handleAutoresponse };
