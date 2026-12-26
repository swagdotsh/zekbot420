const { currentPrefix } = require('../../prefix');
const { cancelGiveaway } = require('../../features/giveaways');
const { fail } = require('../../ui');

module.exports = {
    name: 'deletegiveaway',
    aliases: ['dg'],
    async execute(message, args) {
        if (!message.member.permissions.has('ModerateMembers')) {
            return message.reply('You need mod permissions to delete a giveaway. <:smirk2:1498272372539785286>');
        }

        const id = Number.parseInt(args[0], 10);
        if (!id) return message.reply(`Usage: \`${currentPrefix()}deletegiveaway <giveaway ID>\``);

        const result = await cancelGiveaway(message.guild, id);
        return message.reply(result.error ? fail(result.error) : result);
    },
};
