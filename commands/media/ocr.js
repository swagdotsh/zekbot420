const { ocrReply } = require('../../features/mediaCommands');
const { isImage } = require('../../features/mediaInput');
const { OCR_LANGUAGES } = require('../../features/imageTools');
const { mediaFromMessage } = require('./_prefixMedia');
const { fail } = require('../../ui');

module.exports = {
    name: 'ocr',
    aliases: ['readtext', 'read'],
    cooldown: 8,
    async execute(message, args) {
        const media = await mediaFromMessage(message, args, isImage);
        if (!media) return message.reply(fail('Attach an image, reply to one, or give me a link.'));
        const lang = args.map((a) => a.toLowerCase()).find((a) => OCR_LANGUAGES[a]) ?? 'eng';
        await message.channel.sendTyping().catch(() => {});
        const result = await ocrReply(media, lang);
        return message.reply(result.error ? fail(result.error) : result);
    },
};
