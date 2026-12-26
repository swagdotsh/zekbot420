const { LANGUAGES, detectLanguage, translateText } = require('../../libretranslate');
const {
    SlashCommandBuilder,
    InteractionContextType,
    EmbedBuilder,
    MessageFlags
} = require('discord.js');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 4,
    data: new SlashCommandBuilder()
        .setName('translate')
        .setDescription('Translate text to another language')
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel
        )
        .addStringOption((opt) =>
            opt
                .setName('text')
                .setDescription('The text to translate')
                .setRequired(true)
        )
        .addStringOption((opt) =>
            opt
                .setName('target')
                .setDescription('Language to translate to, for example en, es, fr, ja')
                .setRequired(false)
        )
        .addStringOption((opt) =>
            opt
                .setName('source')
                .setDescription('Source language, or leave blank for auto-detect')
                .setRequired(false)
        ),

    async execute(interaction) {
        const text = interaction.options.getString('text')?.trim();
        let target = interaction.options.getString('target')?.toLowerCase() || 'en';
        let source = interaction.options.getString('source')?.toLowerCase() || 'auto';

        if (!text) {
            return interaction.reply({
                content: fail('No text to translate.'),
                flags: MessageFlags.Ephemeral
            });
        }

        if (source !== 'auto' && !LANGUAGES.has(source)) {
            return interaction.reply({
                content: fail(`Invalid source language code: \`${source}\`.`),
                flags: MessageFlags.Ephemeral
            });
        }

        if (!LANGUAGES.has(target)) {
            return interaction.reply({
                content: fail(`Invalid target language code: \`${target}\`.`),
                flags: MessageFlags.Ephemeral
            });
        }

        await interaction.deferReply();

        try {
            if (source === 'auto') {
                source = await detectLanguage(text);
            }

            const translated = await translateText(text, source, target);

            const embed = new EmbedBuilder()
                .setColor(0x5865f2)
                .setAuthor({ name: '🌐 Translation' })
                .addFields(
                    {
                        name: `Original (${source})`,
                        value: text.slice(0, 1024)
                    },
                    {
                        name: `Translated (${target})`,
                        value: translated.slice(0, 1024)
                    }
                );

            return interaction.editReply({
                embeds: [embed]
            });
        } catch (err) {
            console.error(err);

            return interaction.editReply({
                content: fail('Translation failed. The language code might be invalid or the service is down.')
            });
        }
    }
};