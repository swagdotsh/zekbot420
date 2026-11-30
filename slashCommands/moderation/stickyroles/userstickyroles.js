const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { setUserRole } = require('../../../features/stickyRoles');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('userstickyroles')
        .setDescription("View a user's sticky roles")
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sub) =>
            sub
                .setName('add')
                .setDescription('Add a sticky role to a user')
                .addUserOption((opt) =>
                    opt
                        .setName('user')
                        .setDescription('The user to add sticky role to')
                        .setRequired(true)
                )
                .addRoleOption((opt) =>
                    opt
                        .setName('role')
                        .setDescription('The role to add as sticky')
                        .setRequired(true)
                )
        )
        .addSubcommand((sub) =>
            sub
                .setName('remove')
                .setDescription('Remove a sticky role from a user')
                .addUserOption((opt) =>
                    opt
                        .setName('user')
                        .setDescription('The user to remove sticky role from')
                        .setRequired(true)
                )
                .addRoleOption((opt) =>
                    opt
                        .setName('role')
                        .setDescription('The role to remove from sticky')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const adding = interaction.options.getSubcommand() === 'add';
        const result = await setUserRole(interaction.member, interaction.options.getUser('user'), interaction.options.getRole('role'), adding);
        return respond(interaction, result, { ephemeral: true });
    },
};
