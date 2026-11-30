const { statusReply } = require('../../features/info');

module.exports = {
    name: 'status',
    async execute(message) {
        const footer = { text: `Requested by ${message.author.tag}`, iconURL: message.author.displayAvatarURL() };
        return message.reply(await statusReply(footer));
    },
};
