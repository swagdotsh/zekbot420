const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { snipeReply } = require('../../features/snipe');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('snipe')
        .setDescription('Show a recently deleted message in this channel')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addIntegerOption((opt) => opt.setName('index').setDescription('Which deleted message to snipe').setRequired(false).setMinValue(1)),

    async execute(interaction) {
        return respond(interaction, snipeReply(interaction.client, interaction.channel.id, interaction.options.getInteger('index') || 1));
    },
};
