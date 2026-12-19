const { ApplicationCommandType, ContextMenuCommandBuilder, MessageFlags } = require('discord.js');
const { transcribeReply } = require('../../features/mediaCommands');
const { fromMessage, isAudioOrVideo } = require('../../features/mediaInput');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 15,
    data: new ContextMenuCommandBuilder()
        .setName('Transcribe')
        .setType(ApplicationCommandType.Message)
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    async execute(interaction) {
        const media = fromMessage(interaction.targetMessage, isAudioOrVideo);
        if (!media) return interaction.reply({ content: fail('That message doesn\'t have a video, voice message or audio file.'), flags: MessageFlags.Ephemeral });
        await interaction.deferReply({ loadingText: 'Listening... this can take a bit for long files.' });
        const result = await transcribeReply(media, 'english');
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
