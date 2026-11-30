const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { deleteVc } = require('../../features/voicemaster');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dvc')
        .setDescription('Delete your VoiceMaster VC')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0),

    async execute(interaction) {
        const result = deleteVc(interaction.member);
        await respond(interaction, result.error ? result : { content: result.content });
        return result.after?.();
    },
};
