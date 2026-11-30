const { rename } = require('../../features/voicemaster');

module.exports = {
    name: 'rmvc',
    aliases: ['renamevc'],
    async execute(message, args) {
        const result = await rename(message.member, args.join(' '));
        return message.reply(result.error ?? result.content);
    },
};
