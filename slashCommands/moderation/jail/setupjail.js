const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { setupJail } = require('../../../features/jail');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setupjail')
        .setDescription('Set up the jail system')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const result = await setupJail({
            guild: interaction.guild,
            manageHint: 'Use `/jail` and `/jail remove`, or `/disable jail` to remove it.',
        });
        return interaction.editReply(result.error ?? result);
    },
};
