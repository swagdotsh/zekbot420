const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { existingSetup, setup } = require('../../../features/reactionMute');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rmsetup')
        .setDescription('Set up reaction mute')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(interaction) {
        const existing = await existingSetup(interaction.guild, '`/reactionmute` or `/unreactionmute`');
        if (existing) return respond(interaction, { content: existing }, { ephemeral: true });

        return respond(interaction, await setup({ guild: interaction.guild, moderator: interaction.user }), { ephemeral: true });
    },
};
