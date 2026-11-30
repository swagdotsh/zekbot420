const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { rename } = require('../../features/voicemaster');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rmvc')
        .setDescription('Rename your VoiceMaster VC')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addStringOption((opt) =>
            opt
                .setName('name')
                .setDescription('New VC name. Leave blank to reset to the default name.')
                .setRequired(false)
                .setMaxLength(100)
        ),

    async execute(interaction) {
        return respond(interaction, await rename(interaction.member, interaction.options.getString('name')));
    },
};
