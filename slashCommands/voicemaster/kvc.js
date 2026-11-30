const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { kick } = require('../../features/voicemaster');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kvc')
        .setDescription('Kick a user from your VoiceMaster VC')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addUserOption((opt) =>
            opt
                .setName('user')
                .setDescription('The user to kick from your VC')
                .setRequired(true)
        ),

    async execute(interaction) {
        return respond(interaction, await kick(interaction.member, interaction.options.getMember('user'), 'That user is not in this server.'));
    },
};
