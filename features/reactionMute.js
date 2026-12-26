const fs = require('fs');
const { PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const { readJson, writeJsonAtomic } = require('../jsonStore');
const { guildFile } = require('../paths');
const { EMOJI, fail, ok } = require('../ui');

const ROLE_NAME = 'Reaction Muted';
const SMIRK = '<:smirk2:1498272372539785286>';

const configPath = (guildId) => guildFile(guildId, 'reactionmute.json');

async function readConfig(guildId) {
    const config = await readJson(configPath(guildId), null).catch(() => null);
    return config && typeof config === 'object' ? config : null;
}

function botCheck(guild, action) {
    const me = guild.members.me;
    if (!me) return { error: `I could not verify my own permissions. ${SMIRK}` };
    if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return { error: `I need the **Manage Roles** permission to ${action}. ${SMIRK}` };
    }
    return { me };
}

async function resolveRole(guild, setupHint) {
    const config = await readConfig(guild.id);
    if (!config?.roleId) return { error: `Reaction mute has not been set up yet. Run ${setupHint} first.` };
    const role = guild.roles.cache.get(config.roleId);
    if (!role) return { error: `The reaction mute role could not be found. Run ${setupHint} again.` };
    return { role };
}

function noticeEmbed({ color, title, description, byLabel, atLabel, moderator, reason, role, guild }) {
    return new EmbedBuilder()
        .setColor(color)
        .setTitle(title)
        .setDescription(description)
        .addFields(
            { name: byLabel, value: moderator.tag, inline: true },
            { name: atLabel, value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
            { name: 'Reason', value: reason, inline: false },
            { name: 'Role', value: role.name, inline: true }
        )
        .setFooter({ text: `Server ID: ${guild.id}` })
        .setTimestamp();
}

async function mute({ guild, member, moderator, target, reason, setupHint }) {
    if (target.id === moderator.id) return { error: "You can't reaction mute yourself." };
    if (target.id === guild.ownerId) return { error: "You can't reaction mute the server owner." };

    const { me, error } = botCheck(guild, 'reaction mute members');
    if (error) return { error };
    const resolved = await resolveRole(guild, setupHint);
    if (resolved.error) return resolved;
    const { role } = resolved;

    if (target.roles.cache.has(role.id)) return { error: `${target.user.tag} is already reaction muted.` };
    if (member.id !== guild.ownerId && target.roles.highest.position >= member.roles.highest.position) {
        return { error: "You can't reaction mute a member with the same or higher role than you." };
    }
    if (role.position >= me.roles.highest.position) {
        return { error: 'I cannot assign the reaction mute role because it is higher than or equal to my highest role.' };
    }
    if (target.roles.highest.position >= me.roles.highest.position) {
        return { error: 'I cannot reaction mute that member because their top role is higher than or equal to my highest role.' };
    }

    try {
        await target.roles.add(role, `Reaction muted by ${moderator.tag}: ${reason}`);
        const embed = noticeEmbed({
            color: '#ff9900', title: 'Reaction Muted', description: `You have been reaction muted in **${guild.name}**.`,
            byLabel: 'Muted By', atLabel: 'Muted At', moderator, reason, role, guild,
        });
        await target.send({ embeds: [embed] }).catch(() => null);
        return { content: `${EMOJI.timeout} **Reaction muted ${target.user.tag}**\n-# Reason: ${reason}` };
    } catch (err) {
        console.error('reactionmute error:', err);
        return { error: 'There was an error applying the reaction mute.' };
    }
}

async function unmute({ guild, moderator, target, reason, setupHint }) {
    const { me, error } = botCheck(guild, 'remove reaction mutes');
    if (error) return { error };
    const resolved = await resolveRole(guild, setupHint);
    if (resolved.error) return resolved;
    const { role } = resolved;

    if (!target.roles.cache.has(role.id)) return { error: `${target.user.tag} is not reaction muted.` };
    if (role.position >= me.roles.highest.position) {
        return { error: 'I cannot remove the reaction mute role because it is higher than or equal to my highest role.' };
    }
    if (target.roles.highest.position >= me.roles.highest.position) {
        return { error: 'I cannot remove the reaction mute role from that member because their top role is higher than or equal to my highest role.' };
    }

    try {
        await target.roles.remove(role, `Reaction unmuted by ${moderator.tag}: ${reason}`);
        const embed = noticeEmbed({
            color: '#43b581', title: 'Reaction Unmuted', description: `Your reaction mute has been removed in **${guild.name}**.`,
            byLabel: 'Removed By', atLabel: 'Removed At', moderator, reason, role, guild,
        });
        await target.send({ embeds: [embed] }).catch(() => null);
        return { content: `**Removed reaction mute from ${target.user.tag}**\n-# Reason: ${reason}` };
    } catch (err) {
        console.error('unreactionmute error:', err);
        return { error: 'There was an error removing the reaction mute.' };
    }
}

async function existingSetup(guild, manageHint) {
    const config = await readConfig(guild.id);
    if (!config) return null;
    const setupUser = await guild.client.users.fetch(config.setupBy).catch(() => null);
    return `# ⚠️ Reaction mute is already set up.\n` +
        `Role: **${config.roleName}** (ID: ${config.roleId})\n` +
        `Set up by: **${setupUser ? setupUser.tag : 'Unknown user'}**\n` +
        `Set up at: <t:${Math.floor(config.setupAt / 1000)}:R>\n` +
        `Use ${manageHint} to manage it. ${SMIRK}`;
}

async function setup({ guild, moderator, role: chosenRole = null }) {
    const { me, error } = botCheck(guild, 'create the reaction mute role');
    if (error) return { error };
    if (!me.permissions.has(PermissionFlagsBits.ManageChannels)) {
        return { error: `I need the **Manage Channels** permission to apply reaction restrictions to channels. ${SMIRK}` };
    }

    const reason = `Reaction mute setup requested by ${moderator.tag}`;
    try {
        const existing = chosenRole ?? guild.roles.cache.find((r) => r.name === ROLE_NAME);
        const role = existing ?? await guild.roles.create({ name: ROLE_NAME, permissions: [], reason });

        let updatedChannels = 0;
        for (const channel of guild.channels.cache.values()) {
            if (!channel.permissionOverwrites) continue;
            await channel.permissionOverwrites.edit(role, { AddReactions: false }, { reason });
            updatedChannels++;
        }

        await writeJsonAtomic(configPath(guild.id), {
            roleId: role.id,
            roleName: role.name,
            createdRole: !existing,
            setupBy: moderator.id,
            setupAt: Date.now(),
        });

        return {
            content: `# ✅ Reaction mute setup complete.\n` +
                `Role: **${role.name}**\n` +
                `Updated channels: **${updatedChannels}**\n` +
                `Reaction mutes are now ready to use.`,
        };
    } catch (err) {
        console.error('rmsetup error:', err);
        return { error: fail('Something went wrong setting up reaction mute. Make sure my role is high enough to manage the new role and channel overwrites.') };
    }
}

async function teardown({ guild, moderator }) {
    const config = await readConfig(guild.id);
    if (!config?.roleId) return { error: 'Reaction mute is not set up.' };

    const reason = `Reaction mute removed by ${moderator.tag}`;
    const role = guild.roles.cache.get(config.roleId);
    if (role) {
        const created = config.createdRole ?? role.name === ROLE_NAME;
        if (created && !role.managed && role.position < guild.members.me.roles.highest.position) {
            await role.delete(reason).catch(() => null);
        } else {
            for (const channel of guild.channels.cache.values()) {
                if (!channel.permissionOverwrites?.cache.has(role.id)) continue;
                await channel.permissionOverwrites.edit(role, { AddReactions: null }, { reason }).catch(() => null);
            }
        }
    }

    await fs.promises.rm(configPath(guild.id), { force: true });
    return { content: ok('Reaction mute is off.') };
}

module.exports = { configPath, readConfig, mute, unmute, existingSetup, setup, teardown };
