const { ActivityType, PermissionFlagsBits } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');

const SWEEP_MS = 30 * 60 * 1000;
const MAX_TEXTS = 10;

const store = createGuildStore('badges.json', () => ({
    roleId: null,
    serverTag: true,
    texts: [],
    logChannelId: null,
    granted: [],
}));

const enabledGuilds = new Set();

function customStatus(presence) {
    const custom = presence?.activities?.find((a) => a.type === ActivityType.Custom);
    return [custom?.state, custom?.name !== 'Custom Status' ? custom?.name : null].filter(Boolean).join(' ');
}

function wearsTag(user, guildId) {
    return Boolean(user?.primaryGuild?.identityEnabled && user.primaryGuild.identityGuildId === guildId);
}

function qualifies(member, config, presence = member.presence) {
    if (member.user.bot) return false;
    if (config.serverTag && wearsTag(member.user, member.guild.id)) return 'server tag';
    const status = customStatus(presence).toLowerCase();
    if (status) {
        const hit = config.texts.find((text) => status.includes(text.toLowerCase()));
        if (hit) return `"${hit}" in their status`;
    }
    return null;
}

function canGive(guild, role) {
    const me = guild.members.me;
    return Boolean(role && !role.managed && me?.permissions.has(PermissionFlagsBits.ManageRoles) && role.position < me.roles.highest.position);
}

async function log(guild, config, text) {
    if (!config.logChannelId) return;
    const channel = guild.channels.cache.get(config.logChannelId);
    await channel?.send({ content: text, allowedMentions: { parse: [] } }).catch(() => {});
}

async function check(member, presence) {
    if (!member?.guild || member.user?.bot) return;
    if (!enabledGuilds.has(member.guild.id)) return;
    const config = await store.get(member.guild.id);
    if (!config.roleId) return;
    const role = member.guild.roles.cache.get(config.roleId);
    if (!canGive(member.guild, role)) return;

    const reason = qualifies(member, config, presence);
    const has = member.roles.cache.has(role.id);
    const tracked = config.granted.includes(member.id);

    if (reason && !has) {
        if (!await member.roles.add(role, `Badge: ${reason}`).catch(() => null)) return;
        if (!tracked) await store.update(member.guild.id, (data) => { if (!data.granted.includes(member.id)) data.granted.push(member.id); });
        await log(member.guild, config, `🏷️ Gave ${role} to ${member} for having the ${reason}.`);
    } else if (!reason && has && tracked) {
        if (!await member.roles.remove(role, 'Badge: no longer qualifies').catch(() => null)) return;
        await store.update(member.guild.id, (data) => { data.granted = data.granted.filter((id) => id !== member.id); });
        await log(member.guild, config, `🏷️ Took ${role} from ${member}, they don't have the server tag or status text anymore.`);
    } else if (!reason && !has && tracked) {
        await store.update(member.guild.id, (data) => { data.granted = data.granted.filter((id) => id !== member.id); });
    }
}

async function sweep(guild) {
    const config = await store.get(guild.id);
    if (!config.roleId) {
        enabledGuilds.delete(guild.id);
        return { given: 0, taken: 0 };
    }
    enabledGuilds.add(guild.id);
    const role = guild.roles.cache.get(config.roleId);
    if (!canGive(guild, role)) return { error: 'I can\'t give that role. It has to be below my highest role, and I need `Manage Roles`.' };

    const members = await guild.members.fetch({ withPresences: true }).catch(() => guild.members.fetch());
    let given = 0;
    let taken = 0;
    const granted = new Set(config.granted);
    for (const member of members.values()) {
        if (member.user.bot) continue;
        const reason = qualifies(member, config);
        const has = member.roles.cache.has(role.id);
        if (reason && !has) {
            if (await member.roles.add(role, `Badge: ${reason}`).then(() => true).catch(() => false)) {
                given++;
                granted.add(member.id);
            }
        } else if (reason && has) {
            granted.add(member.id);
        } else if (!reason && has && granted.has(member.id)) {
            if (await member.roles.remove(role, 'Badge: no longer qualifies').then(() => true).catch(() => false)) {
                taken++;
                granted.delete(member.id);
            }
        } else if (!reason && !has) {
            granted.delete(member.id);
        }
    }
    await store.update(guild.id, (data) => { data.granted = [...granted]; });
    return { given, taken };
}

async function refreshEnabled(client) {
    const all = await store.all();
    enabledGuilds.clear();
    for (const [guildId, config] of Object.entries(all)) if (config?.roleId && client.guilds.cache.has(guildId)) enabledGuilds.add(guildId);
}

function registerBadgeEvents(client) {
    client.on('presenceUpdate', (oldPresence, newPresence) => {
        if (!newPresence?.guild || !enabledGuilds.has(newPresence.guild.id)) return;
        if (customStatus(oldPresence) === customStatus(newPresence)) return;
        const member = newPresence.member ?? newPresence.guild.members.cache.get(newPresence.userId);
        if (member) check(member, newPresence).catch((error) => console.error('[badges] presence check failed:', error));
    });

    client.on('userUpdate', (oldUser, newUser) => {
        if (oldUser.primaryGuild?.identityGuildId === newUser.primaryGuild?.identityGuildId
            && oldUser.primaryGuild?.identityEnabled === newUser.primaryGuild?.identityEnabled) return;
        for (const guildId of enabledGuilds) {
            const member = client.guilds.cache.get(guildId)?.members.cache.get(newUser.id);
            if (member) check(member).catch((error) => console.error('[badges] user check failed:', error));
        }
    });

    client.on('guildMemberAdd', (member) => {
        if (enabledGuilds.has(member.guild.id)) check(member).catch(() => {});
    });
}

async function startBadgeLoop(client) {
    await refreshEnabled(client);
    const run = async () => {
        for (const guildId of [...enabledGuilds]) {
            const guild = client.guilds.cache.get(guildId);
            if (guild) await sweep(guild).catch((error) => console.error(`[badges] sweep failed for ${guildId}:`, error));
        }
    };
    run();
    setInterval(run, SWEEP_MS).unref();
}

module.exports = { store, MAX_TEXTS, sweep, refreshEnabled, registerBadgeEvents, startBadgeLoop, enabledGuilds };
