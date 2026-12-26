const { currentPrefix } = require('../../prefix');
const { findActiveGiveaway, endGiveawayEarly } = require('../../features/giveaways');
const { fail } = require('../../ui');

module.exports = {
    name: 'endgiveaway',
    aliases: ['endg'],
    async execute(message, args) {
        if (!message.member.permissions.has('ModerateMembers')) {
            return message.reply('You need mod permissions to end a giveaway. <:smirk2:1498272372539785286>');
        }

        const id = Number.parseInt(args[0], 10);
        if (!id) return message.reply(`Usage: \`${currentPrefix()}endgiveaway <giveaway ID>\``);

        const found = await findActiveGiveaway(message.guild.id, id);
        if (found.error) return message.reply(fail(found.error));
        return message.reply(await endGiveawayEarly(message.client, found.giveaway));
    },
};
