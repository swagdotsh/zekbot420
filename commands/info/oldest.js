const { accountAgeReply } = require('../../features/lookups');
const { fail } = require('../../ui');

module.exports = {
    name: 'oldest',
    aliases: ['oldestaccount'],
    async execute(message, args) {
        if (!message.guild) return;
        const count = Math.min(25, Math.max(1, Number.parseInt(args[0], 10) || 10));
        const result = await accountAgeReply(message.guild, 'oldest', count);
        return message.reply(result.error ? fail(result.error) : result);
    },
};
