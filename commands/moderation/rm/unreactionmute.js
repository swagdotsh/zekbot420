const { PermissionFlagsBits } = require('discord.js');
const { currentPrefix } = require('../../../prefix');
const { unmute } = require('../../../features/reactionMute');
const { fail } = require('../../../ui');

module.exports = {
    name: 'unreactionmute',
    aliases: ['unrmute', 'unrm'],
    async execute(message, args) {
        if (!message.guild) return;

        if (!message.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return message.reply('You do not have permission to remove reaction mutes. <:smirk2:1498272372539785286>');
        }

        const target = message.mentions.members.first();
        if (!target) {
            return message.reply(`Mention a user to unreactionmute. Example: \`${currentPrefix()}unreactionmute @user appeal accepted\``);
        }

        const result = await unmute({
            guild: message.guild,
            moderator: message.author,
            target,
            reason: args.slice(1).join(' ').trim() || 'No reason specified',
            setupHint: `\`${currentPrefix()}rmsetup\``,
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
