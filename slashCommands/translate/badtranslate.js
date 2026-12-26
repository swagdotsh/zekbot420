const { SlashCommandBuilder, InteractionContextType, MessageFlags } = require('discord.js');
const { validate, mangle } = require('../../features/badTranslate');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 8,
    data: new SlashCommandBuilder()
        .setName('badtranslate')
        .setDescription('Badly translate text word-by-word')
        .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
        .addStringOption((opt) => opt.setName('source').setDescription('Source language code, example: en').setRequired(true))
        .addStringOption((opt) => opt.setName('destination').setDescription('Destination language code, example: fr').setRequired(true))
        .addStringOption((opt) => opt.setName('text').setDescription('The text to badly translate').setRequired(true).setMaxLength(1000)),

    async execute(interaction) {
        const request = {
            source: interaction.options.getString('source')?.toLowerCase(),
            target: interaction.options.getString('destination')?.toLowerCase(),
            text: interaction.options.getString('text')?.trim(),
        };
        const error = validate(request);
        if (error) return interaction.reply({ content: error, flags: MessageFlags.Ephemeral });

        await interaction.deferReply();
        const result = await mangle(request);
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
