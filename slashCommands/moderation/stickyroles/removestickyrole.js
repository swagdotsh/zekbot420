const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { removeRole } = require('../../../features/stickyRoles');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removestickyrole')
        .setDescription('Remove a sticky role')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addRoleOption((opt) =>
            opt
                .setName('role')
                .setDescription('The role to remove from sticky roles')
                .setRequired(true)
        ),

    async execute(interaction) {
        const result = await removeRole(interaction.guild.id, interaction.options.getRole('role'));
        return respond(interaction, result, { ephemeral: true });
    },
};
