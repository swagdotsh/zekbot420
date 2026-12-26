const { PermissionFlagsBits } = require('discord.js');
const { canModerate } = require('../../hierarchy');
const { ok, fail } = require('../../ui');

module.exports = {
    name: 'nick',
    aliases: ['nickname'],
    async execute(message, args) {
        if (!message.guild) return;

        const mentionedMember = message.mentions.members.first();
        let target = message.member;
        let newNickname;

        const canManage = message.member.permissions.has(PermissionFlagsBits.ManageNicknames);

        if (mentionedMember && mentionedMember.id !== message.author.id) {
            if (!canManage) return message.reply(fail('You need the `Manage Nicknames` permission to change someone else\'s nickname.'));
            if (!canModerate(message.member, mentionedMember)) return message.reply(fail('You can\'t change the nickname of someone with the same or higher role than you.'));

            target = mentionedMember;
            newNickname = args.slice(1).join(' ').trim();
        } else {
            if (!canManage && !message.member.permissions.has(PermissionFlagsBits.ChangeNickname)) return message.reply(fail('You do not have permission to change your nickname.'));
            newNickname = (mentionedMember ? args.slice(1) : args).join(' ').trim();
        }

        if (!target.manageable) {
            return message.reply(fail('I can\'t change that nickname.'));
        }

        try {
            await target.setNickname(newNickname || null);

            if (newNickname) {
                return message.reply(ok(`Changed ${target.user.id === message.author.id ? 'your' : `${target.user.username}'s`} nickname to **${newNickname}**.`));
            }

            return message.reply(ok(`Reset ${target.user.id === message.author.id ? 'your' : `${target.user.username}'s`} nickname.`));
        } catch (err) {
            console.error('Error changing nickname:', err);
            return message.reply(fail('Something went wrong while changing that nickname.'));
        }
    }
};
