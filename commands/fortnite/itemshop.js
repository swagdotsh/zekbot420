const { currentPrefix } = require('../../prefix');
const { SECTIONS, sendItemShop } = require('../../features/fortnite');

module.exports = {
    name: 'itemshop',
    cooldown: 5,
    aliases: ['fnshop', 'is'],
    async execute(message, args) {
        const section = args[0]?.toLowerCase();
        if (section && !SECTIONS.includes(section)) {
            const prefix = currentPrefix();
            return message.reply(`Usage: \`${prefix}itemshop\` • \`${prefix}itemshop featured\` • \`${prefix}itemshop daily\``);
        }
        return sendItemShop({ section: section || 'featured', ownerId: message.author.id, send: (payload) => message.reply(payload) });
    },
};
