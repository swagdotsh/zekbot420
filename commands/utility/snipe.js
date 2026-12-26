const { snipeReply } = require('../../features/snipe');
const { fail } = require('../../ui');

module.exports = {
    name: 'snipe',
    aliases: ['s'],
    async execute(message, args) {
        const result = snipeReply(message.client, message.channel.id, Number.parseInt(args[0], 10) || 1);
        return message.reply(result.error ? fail(result.error) : result);
    },
};
