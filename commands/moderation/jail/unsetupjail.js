const { removeJail } = require('../../../features/jail');

module.exports = {
    name: 'unsetupjail',
    aliases: ['unsjail'],
    async execute(message) {
        if (!message.member.permissions.has('ManageGuild')) {
            return message.reply('You need the **Manage Server** permission to run this. <:smirk2:1498272372539785286>');
        }
        const result = await removeJail(message.guild);
        return message.reply(result.error ?? result.content);
    },
};
