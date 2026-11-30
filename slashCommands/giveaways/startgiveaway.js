const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, InteractionContextType } = require('discord.js');
const { startGiveaway } = require('../../features/giveaways');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('startgiveaway')
        .setDescription('Start a giveaway')
        .setContexts(InteractionContextType.Guild)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addStringOption((opt) => opt.setName('duration').setDescription('Duration of the giveaway, e.g. 10m, 2h, 1d').setRequired(true))
        .addBooleanOption((opt) => opt.setName('dm_winner').setDescription('Whether to DM the winner').setRequired(true))
        .addChannelOption((opt) => opt
            .setName('channel')
            .setDescription('Channel to post the giveaway in')
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true))
        .addStringOption((opt) => opt.setName('title').setDescription('Giveaway title/prize').setRequired(true)),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return respond(interaction, { error: 'You need mod permissions to start a giveaway. <:smirk2:1498272372539785286>' });
        }

        return respond(interaction, await startGiveaway({
            guild: interaction.guild,
            channel: interaction.options.getChannel('channel', true),
            moderator: interaction.user,
            title: interaction.options.getString('title', true).trim(),
            durationText: interaction.options.getString('duration', true),
            dmWinner: interaction.options.getBoolean('dm_winner', true),
        }), { ephemeral: true });
    },
};
