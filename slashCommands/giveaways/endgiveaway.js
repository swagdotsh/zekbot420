const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { findActiveGiveaway, endGiveawayEarly } = require('../../features/giveaways');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('endgiveaway')
        .setDescription('End a giveaway early and pick a winner')
        .setContexts(InteractionContextType.Guild)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addIntegerOption((opt) => opt.setName('giveaway_id').setDescription('The giveaway ID').setRequired(true)),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return respond(interaction, { error: 'You need mod permissions to end a giveaway. <:smirk2:1498272372539785286>' });
        }

        const found = await findActiveGiveaway(interaction.guild.id, interaction.options.getInteger('giveaway_id', true));
        if (found.error) return respond(interaction, found);

        await interaction.deferReply();
        return interaction.editReply(await endGiveawayEarly(interaction.client, found.giveaway));
    },
};
