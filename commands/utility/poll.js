const { currentPrefix } = require('../../prefix');
module.exports = {
    name: 'poll',
    aliases: ['vote', 'p'],
    async execute(message, args) {
        const pollQuestion = args.join(' ').trim();
        if (!pollQuestion) {
            return message.reply({
                content: `Usage: \`${currentPrefix()}poll <question>\`\nExample: \`${currentPrefix()}poll should i go for a walk today\``
            });
        }

        try {
            await message.react('👍');
            await message.react('👎');
        } catch (err) {
            console.error('Failed to add poll reactions:', err);
            return message.reply({
                content: 'I couldn\'t add reactions to your message. Check my permissions (Add Reactions + Read Message History). <:smirk2:1498272372539785286>'
            });
        }

    }
};
