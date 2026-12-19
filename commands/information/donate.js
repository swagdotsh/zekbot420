const { donateReply } = require('../../features/donate');

module.exports = {
    name: 'donate',
    aliases: ['kofi', 'support', 'tip'],
    execute(message) {
        return message.reply(donateReply());
    },
};
