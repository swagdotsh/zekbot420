const { PermissionFlagsBits } = require('discord.js');
const { timeoutMember } = require('../../features/timeouts');
const { fail } = require('../../ui');

module.exports = {
    name: 'timeout',
    aliases: ['mute', 'to', 'time'],
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return message.reply('You do not have permission to timeout members. <:smirk2:1498272372539785286>');
        }

        const target = message.mentions.members.first();
        if (!target) return message.reply(fail('Mention a user to timeout.'));

        const result = await timeoutMember({
            guild: message.guild,
            member: message.member,
            moderator: message.author,
            target,
            durationText: args[1],
            reason: args.slice(2).join(' ') || 'No reason specified',
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
