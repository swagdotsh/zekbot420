const { ChannelType, EmbedBuilder, PermissionFlagsBits, RESTJSONErrorCodes } = require('discord.js');
const { getJailConfig, setJailConfig, deleteJailConfig, jailUser, getJailedUser, getJailedUsers, unjailUser } = require('../jailHandler');
const { logJail, logUnjail } = require('../log');
const { parseSimpleDuration, formatLargestUnit } = require('../duration');
const { punishmentEmbed } = require('../punishmentMessages');

const SMIRK = '<:smirk2:1498272372539785286>';
const REASON = 'zekbot420 jail setup';
const RESTRICTED_TYPES = [ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildCategory];

const parseJailDuration = (input) => parseSimpleDuration(input, 'mhd');

const GONE = [RESTJSONErrorCodes.UnknownMember, RESTJSONErrorCodes.UnknownUser];

async function fetchMember(guild, userId) {
    const cached = guild.members.cache.get(userId);
    if (cached) return cached;
    try {
        return await guild.members.fetch(userId);
    } catch (error) {
        if (GONE.includes(error.code)) return null;
        throw error;
    }
}

async function restoreMember(guild, userId) {
    const member = await fetchMember(guild, userId);
    if (!member) return false;

    const jailed = await getJailedUser(guild.id, userId);
    const savedRoles = jailed?.saved_roles ? jailed.saved_roles.split(',').filter(Boolean) : [];
    const restore = savedRoles.filter((id) => guild.roles.cache.has(id) && !guild.roles.cache.get(id).managed);
    const keepManaged = member.roles.cache.filter((r) => r.managed).map((r) => r.id);
    await member.roles.set([...new Set([...restore, ...keepManaged])], 'Unjailed');
    await unjailUser(guild.id, userId);
    return member;
}

async function jail({ guild, moderator, target, durationMs, setupHint }) {
    if (target.id === moderator.id) return { error: "You can't jail yourself." };
    if (target.permissions.has(PermissionFlagsBits.ManageGuild)) return { error: "You can't jail an admin." };

    const config = await getJailConfig(guild.id);
    if (!config) return { error: `Jail system is not set up. Run ${setupHint} first.` };
    if (await getJailedUser(guild.id, target.id)) return { error: 'That user is already jailed.' };

    const jailRole = guild.roles.cache.get(config.jail_role_id);
    const jailChannel = guild.channels.cache.get(config.jail_channel_id);
    if (!jailRole || !jailChannel) return { error: `Jail role or channel is missing. Run ${setupHint} again.` };

    const savedRoles = target.roles.cache.filter((r) => r.id !== guild.roles.everyone.id && !r.managed).map((r) => r.id).join(',');
    const managedRoles = [...target.roles.cache.filter((r) => r.managed).values()];
    await target.roles.set([jailRole, ...managedRoles], `Jailed by ${moderator.user.tag}`);
    await jailUser(guild.id, target.id, savedRoles, durationMs ? Date.now() + durationMs : null);
    await logJail(null, guild, target, moderator, durationMs ? formatLargestUnit(durationMs) : null);

    const durationText = durationMs ? ` for **${formatLargestUnit(durationMs)}**` : ' indefinitely';
    const notice = await punishmentEmbed('jail', {
        guild,
        user: target.user,
        moderator: moderator.user,
        duration: durationMs ? formatLargestUnit(durationMs) : 'forever',
    }, new EmbedBuilder().setColor('#ff0000').setDescription(`🔒 <@${target.id}>, you have been jailed${durationText} by **${moderator.user.tag}**.`));
    if (notice) {
        await jailChannel.send({ embeds: [notice] }).catch(() => {});
    }
    return { content: `✅ **${target.user.tag}** has been jailed${durationText}.` };
}

async function unjail({ guild, moderator, target }) {
    if (!await getJailConfig(guild.id)) return { error: 'Jail system is not set up.' };
    if (!await getJailedUser(guild.id, target.id)) return { error: 'That user is not jailed.' };
    if (!await restoreMember(guild, target.id)) return { error: 'Could not find that member in the server.' };

    await logUnjail(null, guild, target, moderator, false);
    return { content: `✅ **${target.user.tag}** has been unjailed.` };
}

async function setupJail({ guild, manageHint }) {
    if (await getJailConfig(guild.id)) return { error: `Jail is already configured. ${manageHint} ${SMIRK}` };

    const jailRole = guild.roles.cache.find((r) => r.name === 'Jailed')
        ?? await guild.roles.create({ name: 'Jailed', color: '#808080', reason: REASON });
    const jailChannel = guild.channels.cache.find((c) => c.name === 'jail') ?? await guild.channels.create({
        name: 'jail',
        type: ChannelType.GuildText,
        permissionOverwrites: [
            { id: guild.roles.everyone.id, deny: ['ViewChannel'] },
            { id: jailRole.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'], deny: ['AddReactions', 'AttachFiles', 'EmbedLinks'] },
        ],
        reason: REASON,
    });

    const channels = guild.channels.cache.filter((c) => c.id !== jailChannel.id && RESTRICTED_TYPES.includes(c.type));
    for (const channel of channels.values()) {
        await channel.permissionOverwrites.edit(jailRole, { ViewChannel: false }).catch(() => {});
    }
    await setJailConfig(guild.id, jailChannel.id, jailRole.id);

    return {
        embeds: [new EmbedBuilder()
            .setColor('#5865f2')
            .setTitle('🔒 Jail Setup Complete')
            .addFields(
                { name: 'Jail Channel', value: `<#${jailChannel.id}>`, inline: true },
                { name: 'Jail Role', value: `<@&${jailRole.id}>`, inline: true },
                { name: 'Channels Restricted', value: `${channels.size}`, inline: true }
            )],
    };
}

async function removeJail(guild) {
    const config = await getJailConfig(guild.id);
    if (!config) return { error: 'The jail system is not set up in this server.' };

    let released = 0;
    for (const row of await getJailedUsers(guild.id)) {
        let restored;
        try {
            restored = await restoreMember(guild, row.user_id);
        } catch (error) {
            console.error(`Failed to release ${row.user_id} from jail in ${guild.id}:`, error);
            const already = released ? ` I'd already released ${released} ${released === 1 ? 'member' : 'members'}.` : '';
            return { error: `I couldn't give <@${row.user_id}> their roles back, so I stopped removing the jail.${already} The jail role, channel and everyone still in jail are left as they are. Check that my role is above theirs and try again.` };
        }
        if (restored === false) await unjailUser(guild.id, row.user_id);
        released++;
    }

    const jailRole = guild.roles.cache.get(config.jail_role_id);
    if (jailRole) {
        for (const channel of guild.channels.cache.filter((c) => RESTRICTED_TYPES.includes(c.type)).values()) {
            await channel.permissionOverwrites.delete(jailRole).catch(() => {});
        }
        await jailRole.delete('zekbot420 jail unsetup').catch(() => {});
    }
    await guild.channels.cache.get(config.jail_channel_id)?.delete('zekbot420 jail unsetup').catch(() => {});
    await deleteJailConfig(guild.id);
    return { content: '✅ The jail system has been removed.' };
}

module.exports = { parseJailDuration, fetchMember, restoreMember, jail, unjail, setupJail, removeJail };
