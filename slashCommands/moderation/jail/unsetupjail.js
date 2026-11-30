const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { removeJail } = require('../../../features/jail');
const { respond, fail } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unsetupjail')
        .setDescription('Remove the jail system from this server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addBooleanOption((opt) => opt.setName('confirm').setDescription('Confirm that you want to remove the jail role/channel/config').setRequired(true)),

    async execute(interaction) {
        if (!interaction.options.getBoolean('confirm')) {
            return respond(interaction, { error: 'Cancelled. Set `confirm` to True to remove the jail system.' });
        }
        const result = await removeJail(interaction.guild);
        return respond(interaction, result.error ? { error: fail(result.error) } : result, { ephemeral: true });
    },
};
