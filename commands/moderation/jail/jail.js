const { currentPrefix } = require('../../../prefix');
const { jail, parseJailDuration } = require('../../../features/jail');
const { fail } = require('../../../ui');

module.exports = {
    name: 'jail',
    async execute(message, args) {
        if (!message.member.permissions.has('ModerateMembers')) {
            return message.reply('You need the **Moderate Members** permission to run this. <:smirk2:1498272372539785286>');
        }

        const target = message.mentions.members.first() || (args[0] ? await message.guild.members.fetch(args[0]).catch(() => null) : null);
        if (!target) return message.reply(fail('Could not find that user.'));

        const result = await jail({
            guild: message.guild,
            moderator: message.member,
            target,
            durationMs: parseJailDuration(args[1]),
            setupHint: `\`${currentPrefix()}setupjail\``,
        });
        return message.reply(result.error ? fail(result.error) : '👍');
    },
};
