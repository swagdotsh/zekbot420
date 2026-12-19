const { SlashCommandBuilder } = require('discord.js');
const { ocrReply } = require('../../features/mediaCommands');
const { OCR_LANGUAGES } = require('../../features/imageTools');
const { KINDS, pickMedia } = require('./_mediaOptions');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 8,
    data: new SlashCommandBuilder()
        .setName('ocr')
        .setDescription('Pull the text out of an image')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addAttachmentOption((opt) => opt.setName('file').setDescription('The image to read'))
        .addStringOption((opt) => opt.setName('link').setDescription('Or a link to an image').setMaxLength(1000))
        .addStringOption((opt) => opt.setName('language').setDescription('The language of the text (default: English)')
            .addChoices(...Object.entries(OCR_LANGUAGES).map(([value, name]) => ({ name, value })))),

    async execute(interaction) {
        await interaction.deferReply({ loadingText: 'Reading the image...' });
        const media = await pickMedia(interaction, 'image');
        if (!media) return interaction.editReply(fail(KINDS.image.missing));
        const result = await ocrReply(media, interaction.options.getString('language') ?? 'eng');
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
