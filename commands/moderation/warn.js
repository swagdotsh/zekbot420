const { PermissionFlagsBits } = require('discord.js');
const { currentPrefix } = require('../../prefix');
const { addWarn } = require('../../features/warns');
const { fail } = require('../../ui');

module.exports = {
    name: 'warn',
    aliases: ['warning'],
    async execute(message, args) {
        if (!message.guild) return;

        if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return message.reply('You do not have permission to warn members. <:smirk2:1498272372539785286>');
        }

        const target = message.mentions.members.first();
        if (!target) return message.reply(fail(`Mention a user to warn. Example: \`${currentPrefix()}warn @user spamming\``));
        if (target.id === message.author.id) return message.reply(fail("You can't warn yourself."));

        const reason = args.slice(1).join(' ').trim() || 'No reason specified';
        return message.reply(await addWarn({ client: message.client, guild: message.guild, target, moderator: message.author, reason }));
    },
};
