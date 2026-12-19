const { PermissionFlagsBits } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');
const { fetchLimited } = require('./safeFetch');

const MAX_ICON_BYTES = 256 * 1024;

const store = createGuildStore('boosterRoles.json', () => ({
    enabled: false,
    anchorRoleId: null,
    roles: {},
}));

function isBooster(member) {
    return Boolean(member?.premiumSinceTimestamp);
}

function botCanManage(guild) {
    return guild.members.me?.permissions.has(PermissionFlagsBits.ManageRoles);
}

function targetPosition(guild, config) {
    const me = guild.members.me;
    const anchor = config.anchorRoleId ? guild.roles.cache.get(config.anchorRoleId) : null;
    if (anchor && anchor.position < me.roles.highest.position) return anchor.position + 1;
    return Math.max(1, me.roles.highest.position);
}

async function ownRole(guild, userId) {
    const config = await store.get(guild.id);
    const roleId = config.roles[userId];
    const role = roleId ? guild.roles.cache.get(roleId) : null;
    if (roleId && !role) await store.update(guild.id, (data) => { delete data.roles[userId]; });
    return role ?? null;
}

async function createRole(member, { name, color }) {
    const guild = member.guild;
    const config = await store.get(guild.id);
    if (!config.enabled) return { error: 'Booster roles aren\'t turned on here. A moderator can turn them on with `/boosterrole setup`.' };
    if (!isBooster(member)) return { error: 'Only server boosters can make their own role.' };
    if (!botCanManage(guild)) return { error: 'I need the `Manage Roles` permission.' };
    if (await ownRole(guild, member.id)) return { error: 'You already have a booster role. Change it with `/boosterrole name`, `color` or `icon`.' };

    const role = await guild.roles.create({
        name,
        color: color ?? undefined,
        permissions: [],
        mentionable: false,
        hoist: false,
        position: targetPosition(guild, config),
        reason: `Booster role for ${member.user.tag}`,
    });
    await store.update(guild.id, (data) => { data.roles[member.id] = role.id; });
    await member.roles.add(role, 'Booster role').catch(() => {});
    return { role };
}

async function editRole(member, changes) {
    const role = await ownRole(member.guild, member.id);
    if (!role) return { error: 'You don\'t have a booster role yet. Make one with `/boosterrole create`.' };
    if (!isBooster(member)) return { error: 'Your booster role only works while you boost.' };
    if (!role.editable) return { error: 'I can\'t edit your role anymore. Ask a moderator to move my role above it.' };
    await role.edit({ ...changes, reason: `Booster role edited by ${member.user.tag}` });
    if (!member.roles.cache.has(role.id)) await member.roles.add(role, 'Booster role').catch(() => {});
    return { role };
}

async function iconFromInput({ attachment, emoji, client }) {
    if (attachment) {
        if (!/^image\/(png|jpe?g|webp|gif)/.test(attachment.contentType ?? '')) return { error: 'The icon has to be a PNG, JPG or WebP image.' };
        if (attachment.size > MAX_ICON_BYTES) return { error: 'Role icons can be at most 256 KB.' };
        return { icon: await fetchLimited(attachment.url, { maxBytes: MAX_ICON_BYTES }) };
    }
    const text = emoji?.trim();
    if (!text) return { icon: null };
    const custom = text.match(/<a?:\w+:(\d+)>/);
    if (custom) {
        const url = `https://cdn.discordapp.com/emojis/${custom[1]}.png?size=128`;
        return { icon: await fetchLimited(url, { maxBytes: MAX_ICON_BYTES }) };
    }
    if (/\p{Extended_Pictographic}/u.test(text)) return { unicodeEmoji: text };
    return { error: 'Give an emoji or attach an image.' };
}

async function removeRole(guild, userId, reason = 'Stopped boosting') {
    const config = await store.get(guild.id);
    const roleId = config.roles[userId];
    if (!roleId) return false;
    await store.update(guild.id, (data) => { delete data.roles[userId]; });
    const role = guild.roles.cache.get(roleId);
    if (role?.editable) await role.delete(reason).catch(() => {});
    return true;
}

async function syncBoosterRoles(client) {
    const all = await store.all();
    for (const [guildId, config] of Object.entries(all)) {
        const ids = Object.keys(config?.roles ?? {});
        if (!ids.length) continue;
        const guild = client.guilds.cache.get(guildId);
        if (!guild) continue;
        const members = await guild.members.fetch({ user: ids }).catch(() => null);
        if (!members) continue;
        for (const userId of ids) {
            if (!isBooster(members.get(userId))) await removeRole(guild, userId).catch(() => {});
        }
    }
}

module.exports = { store, isBooster, ownRole, createRole, editRole, iconFromInput, removeRole, syncBoosterRoles };
