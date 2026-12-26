const { rename } = require('../../features/voicemaster');
const { fail } = require('../../ui');

module.exports = {
    name: 'rmvc',
    aliases: ['renamevc'],
    async execute(message, args) {
        const result = await rename(message.member, args.join(' '));
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
