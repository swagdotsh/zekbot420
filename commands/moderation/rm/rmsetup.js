const { PermissionFlagsBits } = require('discord.js');
const { currentPrefix } = require('../../../prefix');
const { existingSetup, setup } = require('../../../features/reactionMute');
const { fail } = require('../../../ui');

module.exports = {
    name: 'rmsetup',
    aliases: ['reactionmutesetup', 'setupreactionmute'],
    async execute(message) {
        if (!message.guild) return;

        const existing = await existingSetup(message.guild, `\`${currentPrefix()}reactionmute @user\` or \`${currentPrefix()}unreactionmute @user\``);
        if (existing) return message.reply({ content: existing });

        if (!message.member.permissions.has(PermissionFlagsBits.ManageRoles)) {
            return message.reply('You do not have permission to set up reaction muting. <:smirk2:1498272372539785286>');
        }

        const result = await setup({ guild: message.guild, moderator: message.author });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
