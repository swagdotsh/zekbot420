const { InteractionContextType, SlashCommandBuilder } = require('discord.js');
const { seenReply } = require('../../features/lookups');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('seen')
        .setDescription('When someone last sent a message or was in voice here')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addUserOption((opt) => opt.setName('user').setDescription('Who to look up').setRequired(true)),

    async execute(interaction) {
        return respond(interaction, await seenReply(interaction.guild, interaction.options.getUser('user', true)));
    },
};
