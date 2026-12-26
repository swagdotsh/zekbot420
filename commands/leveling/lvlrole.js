const { currentPrefix } = require('../../prefix');
const { setLevelRole, removeLevelRole, getLevelRoles } = require('../../leveling');
const { reactionRoleBlocker } = require('../../reactionRoles');
const { ok, fail } = require('../../ui');

module.exports = {
    name: 'lvlrole',
    aliases: ['lvlroleset', 'levelrole', 'levelroleset', 'levelroleadd'],
    async execute(message, args) {
        if (!message.member.permissions.has('ManageGuild')) {
            return message.reply('You need the **Manage Server** permission to run this. <:smirk2:1498272372539785286>');
        }

        if (args[0] === 'list') {
            const roles = await getLevelRoles(message.guild.id);
            if (!roles.length) return message.reply(fail('No level roles set up yet.'));

            const list = roles.map(r => `Level ${r.level} → <@&${r.role_id}>`).join('\n');
            return message.reply({ embeds: [{ color: 0x5865f2, title: '🎖️ Level Roles', description: list }] });
        }

        if (args[0] === 'remove') {
            const level = parseInt(args[1]);
            if (isNaN(level) || level < 1) return message.reply(`Usage: \`${currentPrefix()}lvlrole remove <level>\``);

            const roleId = await removeLevelRole(message.guild.id, level);
            return message.reply(roleId
                ? `<@&${roleId}> will no longer be given at level **${level}**.`
                : `There's no level role set for level **${level}**.`);
        }

        const level = parseInt(args[0]);
        const roleId = args[1]?.replace(/[<@&>]/g, '');
        const role = message.guild.roles.cache.get(roleId);

        if (isNaN(level) || level < 1) return message.reply(fail('Please provide a valid level number.'));
        if (!role) return message.reply(fail('Please mention a valid role.'));
        const problem = reactionRoleBlocker(message.member, role);
        if (problem) return message.reply({ content: fail(problem.replace('by reacting', 'by leveling up')), allowedMentions: { parse: [] } });

        try {
            await setLevelRole(message.guild.id, level, roleId);
            await message.reply(ok(`<@&${roleId}> will now be assigned when a user reaches level **${level}**.`));
        } catch (err) {
            console.error(err);
            await message.reply(fail('Something went wrong saving the role.'));
        }
    }
};
