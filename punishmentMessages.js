const { EmbedBuilder } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');

const KINDS = {
    ban: { label: 'Ban', color: '#ff0000' },
    kick: { label: 'Kick', color: '#ff0000' },
    timeout: { label: 'Timeout', color: '#ff9900' },
    warn: { label: 'Warning', color: '#ffcc00' },
    jail: { label: 'Jail', color: '#7f8c8d' },
};

const PLACEHOLDERS = {
    '{user}': 'mentions them',
    '{username}': 'their username',
    '{server}': 'the server name',
    '{moderator}': 'the moderator\'s username',
    '{reason}': 'the reason given',
    '{duration}': 'how long (timeouts and jail)',
    '{warns}': 'their total warnings (warns)',
};

const store = createGuildStore('punishmentMessages.json', () => ({ messages: {}, disabled: [] }));

function fill(text, vars) {
    const values = {
        '{user}': vars.user ? `<@${vars.user.id}>` : '',
        '{username}': vars.user?.username ?? 'unknown',
        '{server}': vars.guild?.name ?? 'the server',
        '{moderator}': vars.moderator?.username ?? vars.moderator?.tag ?? 'a moderator',
        '{reason}': vars.reason ?? 'No reason specified',
        '{duration}': vars.duration ?? 'unknown',
        '{warns}': vars.warns != null ? String(vars.warns) : '0',
    };
    return text.replace(/\{[a-z]+\}/gi, (token) => values[token.toLowerCase()] ?? token);
}

async function punishmentEmbed(kind, vars, fallback) {
    const config = await store.get(vars.guild.id).catch(() => ({ messages: {}, disabled: [] }));
    if (config.disabled.includes(kind)) return null;
    const custom = config.messages[kind];
    if (!custom) return fallback;
    return new EmbedBuilder()
        .setColor(KINDS[kind].color)
        .setTitle(KINDS[kind].label)
        .setDescription(fill(custom, vars).slice(0, 4096))
        .setFooter({ text: `Server ID: ${vars.guild.id}` })
        .setTimestamp();
}

async function sendPunishmentDm(target, kind, vars, fallback, extra = {}) {
    const embed = await punishmentEmbed(kind, vars, fallback);
    if (!embed) return false;
    try {
        await target.send({ embeds: [embed], ...extra });
        return true;
    } catch (error) {
        if (error?.code !== 50007) console.error(`Error sending ${kind} DM:`, error);
        return false;
    }
}

module.exports = { KINDS, PLACEHOLDERS, store, fill, punishmentEmbed, sendPunishmentDm };
