const { chooseReply, splitChoices } = require('../../features/lookups');
const { currentPrefix } = require('../../prefix');

module.exports = {
    name: 'choose',
    aliases: ['choices', 'pick'],
    async execute(message, args) {
        const result = chooseReply(splitChoices(args.join(' ')));
        if (result.error) return message.reply(`${result.error} Like \`${currentPrefix()}choose pizza, tacos\` or \`${currentPrefix()}choose pizza or tacos\`.`);
        return message.reply(result);
    },
};
