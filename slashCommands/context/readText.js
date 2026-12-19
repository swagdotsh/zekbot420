const { ApplicationCommandType, ContextMenuCommandBuilder, MessageFlags } = require('discord.js');
const { ocrReply } = require('../../features/mediaCommands');
const { fromMessage, isImage } = require('../../features/mediaInput');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 8,
    data: new ContextMenuCommandBuilder()
        .setName('Read Text')
        .setType(ApplicationCommandType.Message)
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    async execute(interaction) {
        const media = fromMessage(interaction.targetMessage, isImage);
        if (!media) return interaction.reply({ content: fail('That message doesn\'t have an image.'), flags: MessageFlags.Ephemeral });
        await interaction.deferReply({ loadingText: 'Reading the image...' });
        const result = await ocrReply(media, 'eng');
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
