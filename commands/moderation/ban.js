const { PermissionFlagsBits } = require('discord.js');
const { removeMember } = require('../../features/removals');
const { fail } = require('../../ui');

module.exports = {
    name: 'ban',
    aliases: ['byebye'],
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) return message.reply(fail('You need the `Ban Members` permission to use this command.'));

        const target = message.mentions.members.first();
        if (!target) return message.reply(fail('Mention a user to ban.'));

        const result = await removeMember('ban', {
            guild: message.guild,
            member: message.member,
            moderator: message.author,
            target,
            reason: args.slice(1).join(' ') || 'No reason specified',
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
