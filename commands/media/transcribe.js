const { transcribeReply } = require('../../features/mediaCommands');
const { isAudioOrVideo } = require('../../features/mediaInput');
const { LANGUAGES } = require('../../features/transcribe');
const { mediaFromMessage } = require('./_prefixMedia');
const { fail } = require('../../ui');

module.exports = {
    name: 'transcribe',
    aliases: ['stt', 'totext'],
    cooldown: 15,
    async execute(message, args) {
        const media = await mediaFromMessage(message, args, isAudioOrVideo);
        if (!media) return message.reply(fail('Attach a video or audio file, reply to one, or give me a link.'));
        const language = args.map((a) => a.toLowerCase()).find((a) => LANGUAGES[a]) ?? 'english';
        await message.channel.sendTyping().catch(() => {});
        const result = await transcribeReply(media, language);
        return message.reply(result.error ? fail(result.error) : result);
    },
};
