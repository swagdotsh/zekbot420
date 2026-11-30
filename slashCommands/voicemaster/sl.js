const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { setLimit } = require('../../features/voicemaster');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('sl')
        .setDescription('Set or remove the user limit for your VoiceMaster VC')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addIntegerOption((opt) =>
            opt
                .setName('limit')
                .setDescription('User limit from 2-99. Use 0 or leave blank to remove the limit.')
                .setRequired(false)
                .setMinValue(0)
                .setMaxValue(99)
        ),

    async execute(interaction) {
        return respond(interaction, await setLimit(interaction.member, interaction.options.getInteger('limit'), '`/vc limit`'));
    },
};
