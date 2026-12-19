const { SlashCommandBuilder } = require('discord.js');
const { transcribeReply } = require('../../features/mediaCommands');
const { LANGUAGES } = require('../../features/transcribe');
const { KINDS, pickMedia } = require('./_mediaOptions');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 15,
    data: new SlashCommandBuilder()
        .setName('transcribe')
        .setDescription('Write out what\'s said in a video, voice message or audio file')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addAttachmentOption((opt) => opt.setName('file').setDescription('The video or audio file'))
        .addStringOption((opt) => opt.setName('link').setDescription('Or a direct link to a video or audio file').setMaxLength(1000))
        .addStringOption((opt) => opt.setName('language').setDescription('The language they\'re speaking (default: English)')
            .addChoices(...Object.entries(LANGUAGES).map(([value, name]) => ({ name, value })))),

    async execute(interaction) {
        await interaction.deferReply({ loadingText: 'Listening... this can take a bit for long files.' });
        const media = await pickMedia(interaction, 'media');
        if (!media) return interaction.editReply(fail(KINDS.media.missing));
        const result = await transcribeReply(media, interaction.options.getString('language') ?? 'english');
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
