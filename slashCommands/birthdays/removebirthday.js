const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { removeBirthday } = require('../../features/birthdays');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removebirthday')
        .setDescription('Remove your birthday from this server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0),

    async execute(interaction) {
        if (!interaction.guild) return;
        return respond(interaction, await removeBirthday(interaction.guild.id, interaction.user.id), { ephemeral: true });
    },
};
