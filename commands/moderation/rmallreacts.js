const { currentPrefix } = require('../../prefix');
const { removeAllReactions } = require('../../features/reactions');
const { fail } = require('../../ui');

module.exports = {
    name: 'removeallreacts',
    aliases: ['clearreacts', 'clearreactions', 'removeallreactions'],
    async execute(message, args) {
        if (!message.guild) return;

        const prefix = currentPrefix() || ',';
        const result = await removeAllReactions({
            member: message.member,
            channel: message.channel,
            target: {
                replyId: message.reference?.messageId,
                messageId: args[0],
                usage: `Usage: \`${prefix}removeallreacts [message ID]\` or reply to a message with \`${prefix}removeallreacts\`.`,
            },
        });
        if (result.error) return message.reply(fail(result.error));
        return message.react('✅').catch(() => {});
    },
};
