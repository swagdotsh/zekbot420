const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { statusReply, setEnabled } = require('../../../features/stickyRoles');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stickyroles')
        .setDescription('Enable or disable sticky roles for your server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addStringOption((opt) =>
            opt
                .setName('action')
                .setDescription('Enable or disable sticky roles')
                .setRequired(true)
                .addChoices(
                    { name: 'Enable', value: 'on' },
                    { name: 'Disable', value: 'off' },
                    { name: 'View Status', value: 'status' }
                )
        ),

    async execute(interaction) {
        const action = interaction.options.getString('action');
        const result = action === 'status'
            ? await statusReply(interaction.guild.id)
            : await setEnabled(interaction.guild.id, action === 'on');
        return respond(interaction, result, { ephemeral: true });
    },
};
