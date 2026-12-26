const { currentPrefix } = require('../../prefix');
const { LANGUAGES, detectLanguage, translateText } = require('../../libretranslate');
const { fail } = require('../../ui');

module.exports = {
    name: 'translate',
    cooldown: 4,
    aliases: ['tr'],
    async execute(message, args) {
        const reply = message.reference
            ? await message.channel.messages.fetch(message.reference.messageId)
            : null;

        let source = 'auto';
        let target = 'en';
        let text = null;

        if (reply && args.length === 0) {
            text = reply.content;
        } else if (reply && args.length === 1) {
            target = args[0].toLowerCase();
            text = reply.content;
        } else if (!reply && args.length >= 2) {
            if (LANGUAGES.has(args[0].toLowerCase()) && LANGUAGES.has(args[1].toLowerCase())) {
                source = args[0].toLowerCase();
                target = args[1].toLowerCase();
                text = args.slice(2).join(' ');
            } else {
                target = args[0].toLowerCase();
                text = args.slice(1).join(' ');
            }
        } else {
            return message.reply(`Usage: \`${currentPrefix()}translate\` (reply) • \`${currentPrefix()}translate [lang]\` (reply) • \`${currentPrefix()}translate [lang] [text]\` • \`${currentPrefix()}translate [source] [dest] [text]\``);
        }

        if (!text) return message.reply(fail('No text to translate.'));

        if (!LANGUAGES.has(target)) return message.reply(fail(`Invalid target language code: \`${target}\`.`));

        try {
            if (source === 'auto') source = await detectLanguage(text);
            const translated = await translateText(text, source, target);

            await message.reply({
                embeds: [{
                    color: 0x5865f2,
                    author: { name: '🌐 Translation' },
                    fields: [
                        { name: `Original (${source})`, value: text.slice(0, 1024) },
                        { name: `Translated (${target})`, value: translated.slice(0, 1024) }
                    ]
                }]
            });
        } catch (err) {
            console.error(err);
            await message.reply(fail('Translation failed. The language code might be invalid or the service is down.'));
        }
    }
};