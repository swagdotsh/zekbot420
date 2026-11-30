const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { addRole } = require('../../../features/stickyRoles');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('addstickyrole')
        .setDescription('Add a sticky role')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addRoleOption((opt) =>
            opt
                .setName('role')
                .setDescription('The role to mark as sticky')
                .setRequired(true)
        ),

    async execute(interaction) {
        const result = await addRole(interaction.member, interaction.options.getRole('role'), '`/stickyroles mode action: Enable`');
        return respond(interaction, result, { ephemeral: true });
    },
};
