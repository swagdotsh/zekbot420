const { PermissionFlagsBits } = require('discord.js');
const { currentPrefix } = require('../../../prefix');
const { mute } = require('../../../features/reactionMute');
const { fail } = require('../../../ui');

module.exports = {
    name: 'reactionmute',
    aliases: ['rmute', 'rm'],
    async execute(message, args) {
        if (!message.guild) return;

        if (!message.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return message.reply('You do not have permission to reaction mute members. <:smirk2:1498272372539785286>');
        }

        const target = message.mentions.members.first();
        if (!target) {
            return message.reply(`Mention a user to reaction mute. Example: \`${currentPrefix()}reactionmute @user spamming reactions\``);
        }

        const result = await mute({
            guild: message.guild,
            member: message.member,
            moderator: message.author,
            target,
            reason: args.slice(1).join(' ').trim() || 'No reason specified',
            setupHint: `\`${currentPrefix()}rmsetup\``,
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
