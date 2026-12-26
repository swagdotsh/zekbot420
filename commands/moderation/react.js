const { currentPrefix } = require('../../prefix');
const { addReaction } = require('../../features/reactions');
const { fail } = require('../../ui');

module.exports = {
    name: 'react',
    aliases: ['addreact', 'r'],
    async execute(message, args) {
        if (!message.guild) return;

        const prefix = currentPrefix() || ',';
        const result = await addReaction({
            member: message.member,
            channel: message.channel,
            emoji: args[0],
            target: {
                replyId: message.reference?.messageId,
                messageId: args[1],
                usage: `Usage: \`${prefix}react [emoji] [message ID]\` or reply to a message with \`${prefix}react [emoji]\`.`,
            },
        });
        if (result.error) return message.reply(fail(result.error));
        return message.react('✅').catch(() => {});
    },
};
