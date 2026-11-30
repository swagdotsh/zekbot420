const { currentPrefix } = require('../../prefix');
const { emojiRequestError, createEmoji } = require('../../features/emoji');

module.exports = {
    name: 'addemoji',
    cooldown: 5,
    aliases: ['createemoji'],
    async execute(message, args) {
        const [name, urlArg] = args;
        if (message.guild && !name) {
            return message.reply(`Usage: \`${currentPrefix()}addemoji [emoji name] [link to file]\` or attach an image/gif.`);
        }

        const attachment = message.attachments.first();
        const request = { guild: message.guild, member: message.member, name, url: attachment?.url || urlArg, attachment };
        const error = emojiRequestError(request);
        if (error) return message.reply(error);

        const status = await message.reply('<a:spinbot420:1498959085427490937> Downloading and processing emoji...');
        return status.edit(await createEmoji(request));
    },
};
