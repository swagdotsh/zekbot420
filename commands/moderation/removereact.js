const { currentPrefix } = require('../../prefix');
const { removeBotReaction } = require('../../features/reactions');

module.exports = {
    name: 'removereact',
    aliases: ['rr', 'removereaction'],
    async execute(message, args) {
        if (!message.guild) return;

        const prefix = currentPrefix() || ',';
        const result = await removeBotReaction({
            member: message.member,
            channel: message.channel,
            emoji: args[0],
            target: {
                replyId: message.reference?.messageId,
                messageId: args[1],
                usage: `Usage: \`${prefix}removereact [emoji] [message ID]\` or reply to a message with \`${prefix}removereact [emoji]\`.`,
            },
        });
        if (result.error) return message.reply(result.error);
        return message.react('✅').catch(() => {});
    },
};
