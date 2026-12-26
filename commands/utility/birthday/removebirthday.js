const { removeBirthday } = require('../../../features/birthdays');
const { fail } = require('../../../ui');

module.exports = {
    name: 'removebirthday',
    aliases: ['removebday', 'deletebirthday', 'deletebday'],
    async execute(message) {
        if (!message.guild) return;
        const result = await removeBirthday(message.guild.id, message.author.id);
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
