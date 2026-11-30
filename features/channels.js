const { ChannelType, PermissionFlagsBits } = require('discord.js');

const SMIRK = '<:smirk2:1498272372539785286>';

function createChannelPermissionError(member) {
    if (!member.permissions.has(PermissionFlagsBits.ManageChannels)) {
        return `You need the \`Manage Channels\` permission to use this command. ${SMIRK}`;
    }
    if (!member.guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels)) {
        return `I need the \`Manage Channels\` permission to create channels. ${SMIRK}`;
    }
    return null;
}

function privateOverwrites(guild, role) {
    const { ViewChannel, SendMessages, ReadMessageHistory, ManageChannels } = PermissionFlagsBits;
    return [
        { id: guild.roles.everyone.id, deny: [ViewChannel] },
        { id: role.id, allow: [ViewChannel, SendMessages, ReadMessageHistory] },
        { id: guild.members.me.id, allow: [ViewChannel, SendMessages, ManageChannels, ReadMessageHistory] },
    ];
}

async function createTextChannel({ guild, name, category, role }) {
    try {
        const channel = await guild.channels.create({
            name,
            type: ChannelType.GuildText,
            ...(category ? { parent: category.id } : {}),
            ...(role ? { permissionOverwrites: privateOverwrites(guild, role) } : {}),
        });
        return { content: `✅ Created ${channel}${category ? ` in **${category.name}**` : ''}${role ? ` and made it private for ${role}` : ''}.` };
    } catch (error) {
        console.error(error);
        return { error: 'Failed to create the channel.' };
    }
}

module.exports = { createChannelPermissionError, createTextChannel };
