const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { serverInfoEmbed } = require('../../features/info');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('serverinfo')
        .setDescription('Show information about this server')
        .setContexts(InteractionContextType.Guild),

    async execute(interaction) {
        await interaction.deferReply();
        return interaction.editReply({ embeds: [await serverInfoEmbed(interaction.guild)] });
    },
};
