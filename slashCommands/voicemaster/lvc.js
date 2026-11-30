const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { toggleLock } = require('../../features/voicemaster');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lvc')
        .setDescription('Lock or unlock your VoiceMaster VC')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0),

    async execute(interaction) {
        return respond(interaction, await toggleLock(interaction.member, '`/vc lock`'));
    },
};
