const { currentPrefix } = require('../../../prefix');
const { setupJail } = require('../../../features/jail');
const { fail } = require('../../../ui');

module.exports = {
    name: 'setupjail',
    async execute(message) {
        if (!message.member.permissions.has('ManageGuild')) {
            return message.reply('You need the **Manage Server** permission to run this. <:smirk2:1498272372539785286>');
        }

        const prefix = currentPrefix();
        const result = await setupJail({
            guild: message.guild,
            manageHint: `Use \`${prefix}jail @user <duration>\`, \`${prefix}unjail @user\`, or \`${prefix}unsetupjail\` to manage it.`,
        });
        return message.reply(result.error ? fail(result.error) : result);
    },
};
