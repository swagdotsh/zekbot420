const { PermissionFlagsBits } = require('discord.js');
const { untimeoutMember } = require('../../features/timeouts');
const { fail } = require('../../ui');

module.exports = {
    name: 'untimeout',
    aliases: ['unmute', 'uto'],
    async execute(message) {
        if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return message.reply('You do not have permission to remove timeouts. <:smirk2:1498272372539785286>');
        }

        const target = message.mentions.members.first();
        if (!target) return message.reply(fail('Mention a user to untimeout.'));

        const result = await untimeoutMember({ guild: message.guild, moderator: message.author, target });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
