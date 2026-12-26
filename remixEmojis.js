const { PermissionFlagsBits } = require('discord.js');

const MAX_PER_MESSAGE = 10;
const RELATED_CHANCE = 0.7;
const EMOJI = /<a?:\w+:\d+>|\p{RGI_Emoji}/gv;
const CUSTOM_ID = /:(\d+)>$/;

function findEmojis(content) {
    const text = String(content ?? '');
    if (/```/.test(text)) return [];
    return [...new Set(text.match(EMOJI) ?? [])].slice(0, MAX_PER_MESSAGE);
}

function canReactIn(channel) {
    const needed = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AddReactions];
    return Boolean(channel.permissionsFor(channel.guild.members.me)?.has(needed));
}

function usableEmoji(channel, emoji) {
    const id = emoji.match(CUSTOM_ID)?.[1];
    if (!id) return true;
    const { guild } = channel;
    const found = guild.client.emojis.cache.get(id);
    if (!found || found.available === false) return false;
    const home = found.guild;
    if (found.roles.cache.size && !found.roles.cache.some((role) => home.members.me?.roles.cache.has(role.id))) return false;
    return home.id === guild.id || Boolean(channel.permissionsFor(guild.members.me)?.has(PermissionFlagsBits.UseExternalEmojis));
}

function pickEmoji(entries, relatedIds, isUsable) {
    const uses = entries.flatMap((entry) => entry.emojis.filter(isUsable).map((emoji) => ({ emoji, id: entry.id })));
    const related = uses.filter((use) => relatedIds.has(use.id));
    const from = related.length && Math.random() < RELATED_CHANCE ? related : uses;
    return from[Math.floor(Math.random() * from.length)]?.emoji ?? null;
}

function topEmojis(entries, limit) {
    const counts = new Map();
    for (const emoji of entries.flatMap((entry) => entry.emojis)) counts.set(emoji, (counts.get(emoji) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([emoji]) => emoji);
}

module.exports = { findEmojis, canReactIn, usableEmoji, pickEmoji, topEmojis };
