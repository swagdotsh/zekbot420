const {
    SlashCommandBuilder,
    InteractionContextType,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');
const { logSnipeClear } = require('../../log');
const { fail } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clearsnipe')
        .setDescription('Clear the snipe data for this channel')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

    async execute(interaction) {
        const channel = interaction.channel;
        const snipeData = interaction.client.snipes.get(channel.id);

        if (!snipeData) {
            return interaction.reply({
                content: fail('No snipe data to clear in this channel.'),
                flags: MessageFlags.Ephemeral
            });
        }

        interaction.client.snipes.delete(channel.id);

        await logSnipeClear(interaction.client, interaction, interaction.user);

        return interaction.reply('✅');
    }
};