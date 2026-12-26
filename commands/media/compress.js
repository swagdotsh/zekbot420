const { compressReply } = require('../../features/mediaCommands');
const { isImage } = require('../../features/mediaInput');
const { mediaFromMessage } = require('./_prefixMedia');
const { fail } = require('../../ui');

module.exports = {
    name: 'compress',
    aliases: ['shrink'],
    cooldown: 5,
    async execute(message, args) {
        const media = await mediaFromMessage(message, args, isImage);
        if (!media) return message.reply(fail('Attach an image, reply to one, or give me a link.'));
        const quality = Number.parseInt(args.find((arg) => /^\d{1,3}$/.test(arg)), 10);
        await message.channel.sendTyping().catch(() => {});
        const result = await compressReply(media, { quality: quality >= 1 && quality <= 100 ? quality : 70 });
        return message.reply(result.error ? fail(result.error) : result);
    },
};
