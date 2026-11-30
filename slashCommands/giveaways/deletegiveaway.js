const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { cancelGiveaway } = require('../../features/giveaways');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('deletegiveaway')
        .setDescription('Delete/cancel an active giveaway')
        .setContexts(InteractionContextType.Guild)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addIntegerOption((opt) => opt.setName('giveaway_id').setDescription('The giveaway ID').setRequired(true)),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return respond(interaction, { error: 'You need mod permissions to delete a giveaway. <:smirk2:1498272372539785286>' });
        }
        return respond(interaction, await cancelGiveaway(interaction.guild, interaction.options.getInteger('giveaway_id', true)));
    },
};
