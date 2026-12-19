const { SlashCommandBuilder } = require('discord.js');
const { donateReply } = require('../../features/donate');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('donate')
        .setDescription('Support zekbot420 on Ko-fi')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    execute(interaction) {
        return interaction.reply(donateReply());
    },
};
