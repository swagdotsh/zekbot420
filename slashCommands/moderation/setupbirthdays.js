const { PermissionFlagsBits, SlashCommandBuilder, InteractionContextType, MessageFlags } = require('discord.js');
const { setupPermissionError, setupBirthdays } = require('../../features/birthdays');
const { fail } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setupbirthdays')
        .setDescription('Set up the birthday system for this server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild | PermissionFlagsBits.ManageRoles),

    async execute(interaction) {
        if (!interaction.guild) return;

        const denied = setupPermissionError(interaction.member);
        if (denied) return interaction.reply({ content: denied, flags: MessageFlags.Ephemeral });

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        const result = await setupBirthdays({
            guild: interaction.guild,
            moderator: interaction.user,
            alreadyConfiguredHint: 'Members can use `/birthday set`, `/birthday list` and `/birthday remove`.',
        });
        return interaction.editReply(result.error ? fail(result.error) : result.content);
    },
};
