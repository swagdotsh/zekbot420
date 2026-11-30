const { SlashCommandBuilder } = require('discord.js');
const { statusReply } = require('../../features/info');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('status')
        .setDescription('Check zekbot420 service status')
        .setContexts(0, 1),

    async execute(interaction) {
        await interaction.deferReply();
        return interaction.editReply(await statusReply());
    },
};
