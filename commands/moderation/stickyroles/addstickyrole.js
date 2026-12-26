const { PermissionFlagsBits } = require('discord.js');
const { currentPrefix } = require('../../../prefix');
const { findRole } = require('../../../prefixArgs');
const { addRole } = require('../../../features/stickyRoles');
const { fail } = require('../../../ui');

module.exports = {
    name: 'addstickyrole',
    aliases: ['addsticky', 'stickyroleon', 'asr', 'sr', 'stick', 'sticky'],
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            return message.reply('You need the **Manage Server** permission to run this. <:smirk2:1498272372539785286>');
        }

        const prefix = currentPrefix();
        const usage = `Usage: \`${prefix}addstickyrole @role\` or \`${prefix}addstickyrole role_id\``;
        if (!args[0]) return message.reply(`Please specify a role. ${usage}`);
        const role = findRole(message, args[0]);
        if (!role) return message.reply(`Role not found. ${usage}`);

        const result = await addRole(message.member, role, `\`${prefix}stickyroles on\``);
        return message.reply(result.error ? fail(result.error) : result);
    },
};
