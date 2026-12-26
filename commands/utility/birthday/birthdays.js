const { userBirthday, sendBirthdayList } = require('../../../features/birthdays');
const { fail } = require('../../../ui');

module.exports = {
    name: 'birthdays',
    aliases: ['bdaylist', 'birthdaylist'],
    async execute(message) {
        if (!message.guild) return;

        const mentioned = message.mentions.users.first();
        if (mentioned) {
            const result = await userBirthday(message.guild.id, mentioned);
            return message.reply(result.error ? fail(result.error) : result.content);
        }

        return sendBirthdayList({ guild: message.guild, ownerId: message.author.id, send: (payload) => message.reply(payload) });
    },
};
