const { AuditLogEvent, EmbedBuilder } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');
const { modlogChannel } = require('./features/modlogConfig');

const MAX_CAPS = 25;
const MAX_GUARDS = 25;

const capStore = createGuildStore('roleCaps.json', () => ({ caps: {} }));
const guardStore = createGuildStore('roleGuards.json', () => ({ guards: {} }));
const fetchedGuilds = new Set();

async function log(guild, title, description) {
    const channel = await modlogChannel(guild);
    await channel?.send({
        embeds: [new EmbedBuilder().setColor(0xfaa61a).setTitle(title).setDescription(description).setTimestamp()],
        allowedMentions: { parse: [] },
    }).catch(() => {});
}

async function fullMembers(guild) {
    if (fetchedGuilds.has(guild.id)) return;
    await guild.members.fetch().catch(() => null);
    fetchedGuilds.add(guild.id);
}

async function enforceCaps(oldMember, newMember) {
    const added = newMember.roles.cache.filter((role) => !oldMember.roles.cache.has(role.id));
    if (!added.size) return;
    const config = await capStore.get(newMember.guild.id);
    const capped = added.filter((role) => config.caps[role.id] !== undefined);
    if (!capped.size) return;

    await fullMembers(newMember.guild);
    for (const role of capped.values()) {
        const max = config.caps[role.id];
        if (role.members.size <= max) continue;
        if (!role.editable) continue;
        await newMember.roles.remove(role, `Role cap: only ${max} member${max === 1 ? '' : 's'} can have ${role.name}`).catch(() => {});
        await log(newMember.guild, '🧢 Role cap reached', `${newMember} was given ${role}, but only **${max}** member${max === 1 ? '' : 's'} can have it, so I took it back.`);
    }
}

function guardAllows(guild, guard, executor) {
    if (!executor) return true;
    if (executor.id === guild.ownerId || executor.id === guild.client.user.id) return true;
    if (guard.allowedUsers?.includes(executor.id)) return true;
    return guard.allowedRoles?.some((id) => executor.roles.cache.has(id)) ?? false;
}

async function enforceGuards(entry, guild) {
    if (entry.action !== AuditLogEvent.MemberRoleUpdate) return;
    const config = await guardStore.get(guild.id);
    if (!Object.keys(config.guards).length) return;

    const added = entry.changes.find((c) => c.key === '$add')?.new ?? [];
    const removed = entry.changes.find((c) => c.key === '$remove')?.new ?? [];
    const relevant = [
        ...added.filter((r) => config.guards[r.id]).map((r) => ({ id: r.id, adding: true })),
        ...removed.filter((r) => config.guards[r.id]?.guardRemoval).map((r) => ({ id: r.id, adding: false })),
    ];
    if (!relevant.length) return;

    const executor = entry.executorId ? await guild.members.fetch(entry.executorId).catch(() => null) : null;
    const target = await guild.members.fetch(entry.targetId).catch(() => null);
    if (!target) return;

    for (const { id, adding } of relevant) {
        const guard = config.guards[id];
        if (guardAllows(guild, guard, executor)) continue;
        const role = guild.roles.cache.get(id);
        if (!role?.editable) continue;
        const reason = `Role guard: ${executor?.user.tag ?? 'someone'} isn't allowed to ${adding ? 'give' : 'take'} ${role.name}`;
        if (adding) await target.roles.remove(role, reason).catch(() => {});
        else await target.roles.add(role, reason).catch(() => {});

        let punished = '';
        if (guard.punish && executor && !executor.user.bot && executor.moderatable) {
            await executor.timeout(guard.punish * 60 * 1000, reason).catch(() => {});
            punished = ` I timed them out for ${guard.punish} minute${guard.punish === 1 ? '' : 's'}.`;
        }
        await log(guild, '🔐 Role guard', `${executor ?? 'Someone'} tried to ${adding ? 'give' : 'take'} ${role} ${adding ? 'to' : 'from'} ${target}, but they aren't allowed to. I ${adding ? 'took it back' : 'gave it back'}.${punished}`);
    }
}

module.exports = { MAX_CAPS, MAX_GUARDS, capStore, guardStore, enforceCaps, enforceGuards, fullMembers };
