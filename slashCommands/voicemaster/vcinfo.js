const { ChannelType, InteractionContextType, SlashCommandBuilder } = require('discord.js');
const { vcInfo } = require('../../features/voicemaster');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vcinfo')
        .setDescription('See who owns a VoiceMaster VC and how it\'s set up')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addChannelOption((opt) => opt.setName('channel').setDescription('Which VC (default: the one you\'re in)').addChannelTypes(ChannelType.GuildVoice)),

    async execute(interaction) {
        return respond(interaction, vcInfo(interaction.member, interaction.options.getChannel('channel')));
    },
};
