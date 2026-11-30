const { PermissionFlagsBits } = require('discord.js');
const { currentPrefix } = require('../../../prefix');
const { findRole, findMember } = require('../../../prefixArgs');
const { setUserRole } = require('../../../features/stickyRoles');

module.exports = {
    name: 'userstickyroles',
    aliases: ['usersticky'],
    async execute(message, args) {
        if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            return message.reply('You need the **Manage Server** permission to run this. <:smirk2:1498272372539785286>');
        }

        const [action, userArg, roleArg] = args;
        if (!action || !userArg || !roleArg) {
            const prefix = currentPrefix();
            return message.reply(`Usage: \`${prefix}userstickyroles add <@user> <@role>\` or \`${prefix}userstickyroles remove <@user> <@role>\``);
        }
        if (!['add', 'remove'].includes(action.toLowerCase())) return message.reply('Invalid action. Use `add` or `remove`.');

        const user = await findMember(message, userArg);
        if (!user) return message.reply('User not found.');
        const role = findRole(message, roleArg);
        if (!role) return message.reply('Role not found.');

        const result = await setUserRole(message.member, user, role, action.toLowerCase() === 'add');
        return message.reply(result.error ?? result);
    },
};
