const { AuditLogEvent, EmbedBuilder, PermissionFlagsBits, PermissionsBitField } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');
const { modlogChannel } = require('./features/modlogConfig');

const LIMITS = {
    channelDelete: { label: 'Deleting channels', count: 3, window: 60 },
    channelCreate: { label: 'Creating channels', count: 8, window: 60 },
    roleDelete: { label: 'Deleting roles', count: 3, window: 60 },
    roleCreate: { label: 'Creating roles', count: 8, window: 60 },
    ban: { label: 'Banning members', count: 4, window: 60 },
    kick: { label: 'Kicking members', count: 5, window: 60 },
    webhookCreate: { label: 'Creating webhooks', count: 3, window: 60 },
    emojiDelete: { label: 'Deleting emojis and stickers', count: 5, window: 60 },
};

const EVENTS = {
    [AuditLogEvent.ChannelDelete]: 'channelDelete',
    [AuditLogEvent.ChannelCreate]: 'channelCreate',
    [AuditLogEvent.RoleDelete]: 'roleDelete',
    [AuditLogEvent.RoleCreate]: 'roleCreate',
    [AuditLogEvent.MemberBanAdd]: 'ban',
    [AuditLogEvent.MemberKick]: 'kick',
    [AuditLogEvent.WebhookCreate]: 'webhookCreate',
    [AuditLogEvent.EmojiDelete]: 'emojiDelete',
    [AuditLogEvent.StickerDelete]: 'emojiDelete',
};

const DANGEROUS = [
    PermissionFlagsBits.Administrator,
    PermissionFlagsBits.ManageGuild,
    PermissionFlagsBits.ManageRoles,
    PermissionFlagsBits.ManageChannels,
    PermissionFlagsBits.ManageWebhooks,
    PermissionFlagsBits.BanMembers,
    PermissionFlagsBits.KickMembers,
];

const PUNISHMENTS = { strip: 'Take away their roles', kick: 'Kick them', ban: 'Ban them' };

const store = createGuildStore('antinuke.json', () => ({
    enabled: false,
    punishment: 'strip',
    whitelist: [],
    limits: {},
    botAdd: true,
    dangerousPerms: true,
    prune: true,
    vanity: true,
    logChannelId: null,
}));

const hits = new Map();
const punishing = new Set();

const limitFor = (config, key) => ({ ...LIMITS[key], ...(config.limits?.[key] ?? {}) });
const isTrusted = (guild, config, userId) => userId === guild.ownerId || userId === guild.client.user.id || config.whitelist.includes(userId);

function countHit(guildId, userId, key, windowSec) {
    const id = `${guildId}:${userId}:${key}`;
    const now = Date.now();
    const list = (hits.get(id) ?? []).filter((t) => now - t < windowSec * 1000);
    list.push(now);
    hits.set(id, list);
    return list.length;
}

setInterval(() => {
    const now = Date.now();
    for (const [id, list] of hits) if (!list.some((t) => now - t < 10 * 60 * 1000)) hits.delete(id);
}, 5 * 60 * 1000).unref();

async function logChannel(guild, config) {
    if (config.logChannelId) return guild.channels.cache.get(config.logChannelId) ?? null;
    return modlogChannel(guild);
}

async function report(guild, config, { title, description, fields = [] }) {
    const embed = new EmbedBuilder().setColor(0xed4245).setTitle(`🛡️ ${title}`).setDescription(description).addFields(fields).setTimestamp();
    const channel = await logChannel(guild, config);
    await channel?.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => {});
    const owner = await guild.fetchOwner().catch(() => null);
    await owner?.send({ content: `Anti-nuke stepped in on **${guild.name}**.`, embeds: [embed] }).catch(() => {});
}

async function punish(guild, config, userId, why) {
    const key = `${guild.id}:${userId}`;
    if (punishing.has(key)) return null;
    punishing.add(key);
    setTimeout(() => punishing.delete(key), 30 * 1000).unref();

    const member = await guild.members.fetch(userId).catch(() => null);
    const reason = `Anti-nuke: ${why}`;
    if (!member) return 'They already left.';
    const me = guild.members.me;
    if (member.roles.highest.position >= me.roles.highest.position) return 'I couldn\'t punish them, their highest role is above mine.';

    const action = member.user.bot && config.punishment === 'strip' ? 'kick' : config.punishment;
    try {
        if (action === 'ban') {
            await member.ban({ reason });
            return 'Banned them.';
        }
        if (action === 'kick') {
            await member.kick(reason);
            return 'Kicked them.';
        }
        const removable = member.roles.cache.filter((r) => r.id !== guild.id && !r.managed && r.position < me.roles.highest.position);
        await member.roles.remove(removable, reason);
        if (member.isCommunicationDisabled?.() === false && member.moderatable) await member.timeout(60 * 60 * 1000, reason).catch(() => {});
        return `Took away ${removable.size} role${removable.size === 1 ? '' : 's'}${member.moderatable ? ' and timed them out for an hour' : ''}.`;
    } catch (error) {
        console.error('[antinuke] punish failed:', error);
        return 'I tried to punish them but Discord said no.';
    }
}

function addedDangerousPerms(change) {
    if (!change || change.key !== 'permissions') return 0n;
    const before = BigInt(change.old ?? 0);
    const after = BigInt(change.new ?? 0);
    const added = after & ~before;
    return DANGEROUS.reduce((bits, perm) => (added & perm ? bits | perm : bits), 0n);
}

const permNames = (bits) => new PermissionsBitField(bits).toArray().map((n) => n.replace(/([a-z])([A-Z])/g, '$1 $2')).join(', ');

async function handleAuditEntry(entry, guild) {
    const config = await store.get(guild.id);
    if (!config.enabled) return;
    const executorId = entry.executorId;
    if (!executorId || isTrusted(guild, config, executorId)) return;
    const who = `<@${executorId}>`;

    if (entry.action === AuditLogEvent.BotAdd && config.botAdd) {
        const bot = await guild.members.fetch(entry.targetId).catch(() => null);
        await bot?.kick('Anti-nuke: added by someone who isn\'t trusted').catch(() => {});
        await report(guild, config, {
            title: 'Bot removed',
            description: `${who} added <@${entry.targetId}>, but only trusted people can add bots. I kicked the bot.`,
            fields: [{ name: 'Trust someone', value: '`/antinuke trust @user`' }],
        });
        return;
    }

    if (entry.action === AuditLogEvent.MemberPrune && config.prune) {
        const result = await punish(guild, config, executorId, 'pruned members');
        await report(guild, config, { title: 'Member prune', description: `${who} pruned ${entry.extra?.removed ?? 'some'} members.\n${result ?? ''}` });
        return;
    }

    if (entry.action === AuditLogEvent.GuildUpdate && config.vanity) {
        const vanity = entry.changes.find((c) => c.key === 'vanity_url_code');
        if (vanity) {
            const result = await punish(guild, config, executorId, 'changed the vanity link');
            await report(guild, config, { title: 'Vanity link changed', description: `${who} changed the vanity link from \`${vanity.old ?? 'none'}\` to \`${vanity.new ?? 'none'}\`.\n${result ?? ''}` });
        }
        return;
    }

    if (entry.action === AuditLogEvent.RoleUpdate && config.dangerousPerms) {
        const change = entry.changes.find((c) => c.key === 'permissions');
        const added = addedDangerousPerms(change);
        if (!added) return;
        const role = guild.roles.cache.get(entry.targetId);
        if (role?.editable) await role.setPermissions(BigInt(change.old ?? 0), 'Anti-nuke: dangerous permissions added').catch(() => {});
        const result = await punish(guild, config, executorId, 'gave a role dangerous permissions');
        await report(guild, config, {
            title: 'Dangerous permissions blocked',
            description: `${who} gave ${role ?? 'a role'} **${permNames(added)}**. I put the role back the way it was.\n${result ?? ''}`,
        });
        return;
    }

    if (entry.action === AuditLogEvent.MemberRoleUpdate && config.dangerousPerms) {
        const added = entry.changes.find((c) => c.key === '$add')?.new ?? [];
        const risky = added.map((r) => guild.roles.cache.get(r.id)).filter((role) => role && DANGEROUS.some((perm) => role.permissions.has(perm)));
        if (!risky.length) return;
        const target = await guild.members.fetch(entry.targetId).catch(() => null);
        if (target) await target.roles.remove(risky.filter((r) => r.editable), 'Anti-nuke: staff role given by someone who isn\'t trusted').catch(() => {});
        const result = await punish(guild, config, executorId, 'handed out staff roles');
        await report(guild, config, {
            title: 'Staff role taken back',
            description: `${who} gave <@${entry.targetId}> ${risky.join(', ')}. I took ${risky.length === 1 ? 'it' : 'them'} back.\n${result ?? ''}`,
        });
        return;
    }

    if (entry.action === AuditLogEvent.WebhookCreate) {
        const limit = limitFor(config, 'webhookCreate');
        if (countHit(guild.id, executorId, 'webhookCreate', limit.window) <= limit.count) return;
        const hooks = await guild.fetchWebhooks().catch(() => null);
        await hooks?.get(entry.targetId)?.delete('Anti-nuke: too many webhooks').catch(() => {});
    }

    const key = EVENTS[entry.action];
    if (!key) return;
    const limit = limitFor(config, key);
    const count = key === 'webhookCreate'
        ? (hits.get(`${guild.id}:${executorId}:${key}`) ?? []).length
        : countHit(guild.id, executorId, key, limit.window);
    if (count <= limit.count) return;

    const result = await punish(guild, config, executorId, `${limit.label.toLowerCase()} too fast`);
    if (!result) return;
    await report(guild, config, {
        title: `${limit.label} too fast`,
        description: `${who} went over the limit of ${limit.count} in ${limit.window} seconds.\n${result}`,
        fields: [{ name: 'Punishment', value: PUNISHMENTS[config.punishment], inline: true }],
    });
}

module.exports = { store, LIMITS, PUNISHMENTS, handleAuditEntry };
