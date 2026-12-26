const { currentPrefix } = require('../../prefix');
const { setupPermissionError, setupBirthdays } = require('../../features/birthdays');
const { fail } = require('../../ui');

module.exports = {
    name: 'setupbirthdays',
    aliases: ['setupbirthday'],
    async execute(message) {
        if (!message.guild) return;

        const denied = setupPermissionError(message.member);
        if (denied) return message.reply(denied);

        const prefix = currentPrefix();
        const result = await setupBirthdays({
            guild: message.guild,
            moderator: message.author,
            alreadyConfiguredHint: `Use \`${prefix}setbirthday\`, \`${prefix}birthday\`, or \`${prefix}removebirthday\` to manage it.`,
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
