const { PermissionFlagsBits } = require('discord.js');
const { statusReply, setEnabled } = require('../../../features/stickyRoles');
const { fail } = require('../../../ui');

module.exports = {
    name: 'stickyroles',
    aliases: ['stickyrolesconfig'],
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            return message.reply('You need the **Manage Server** permission to run this. <:smirk2:1498272372539785286>');
        }

        const action = args[0]?.toLowerCase();
        const result = action === 'on' || action === 'off'
            ? await setEnabled(message.guild.id, action === 'on')
            : await statusReply(message.guild.id);
        return message.reply(result.error ? fail(result.error) : result);
    },
};
