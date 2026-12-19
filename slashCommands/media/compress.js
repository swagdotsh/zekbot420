const { SlashCommandBuilder } = require('discord.js');
const { compressReply } = require('../../features/mediaCommands');
const { KINDS, pickMedia } = require('./_mediaOptions');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 5,
    data: new SlashCommandBuilder()
        .setName('compress')
        .setDescription('Make an image smaller')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addAttachmentOption((opt) => opt.setName('file').setDescription('The image to compress'))
        .addStringOption((opt) => opt.setName('link').setDescription('Or a link to an image').setMaxLength(1000))
        .addIntegerOption((opt) => opt.setName('quality').setDescription('1-100, lower is smaller (default: 70)').setMinValue(1).setMaxValue(100))
        .addStringOption((opt) => opt.setName('format').setDescription('What to save it as (default: picks the smallest that fits)').addChoices(
            { name: 'Automatic', value: 'auto' },
            { name: 'JPEG', value: 'jpeg' },
            { name: 'WebP', value: 'webp' },
            { name: 'PNG', value: 'png' },
            { name: 'GIF', value: 'gif' },
        ))
        .addIntegerOption((opt) => opt.setName('max_size').setDescription('Shrink so the longest side is at most this many pixels').setMinValue(16).setMaxValue(8192)),

    async execute(interaction) {
        await interaction.deferReply({ loadingText: 'Compressing...' });
        const media = await pickMedia(interaction, 'image');
        if (!media) return interaction.editReply(fail(KINDS.image.missing));
        const result = await compressReply(media, {
            quality: interaction.options.getInteger('quality') ?? 70,
            format: interaction.options.getString('format') ?? 'auto',
            maxSide: interaction.options.getInteger('max_size'),
        });
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
