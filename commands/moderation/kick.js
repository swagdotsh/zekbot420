const { PermissionFlagsBits } = require('discord.js');
const { removeMember } = require('../../features/removals');
const { fail } = require('../../ui');

module.exports = {
    name: 'kick',
    aliases: ['boot'],
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.KickMembers)) return message.reply(fail('You need the `Kick Members` permission to use this command.'));

        const target = message.mentions.members.first();
        if (!target) return message.reply(fail('Mention a user to kick.'));

        const result = await removeMember('kick', {
            guild: message.guild,
            member: message.member,
            moderator: message.author,
            target,
            reason: args.slice(1).join(' ') || 'No reason specified',
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
