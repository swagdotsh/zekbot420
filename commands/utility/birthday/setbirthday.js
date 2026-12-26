const { currentPrefix } = require('../../../prefix');
const { setBirthday } = require('../../../features/birthdays');
const { fail } = require('../../../ui');

module.exports = {
    name: 'setbirthday',
    aliases: ['setbday', 'birthday'],
    async execute(message, args) {
        const prefix = currentPrefix();
        const tzHelp = `Run \`${prefix}helptz\` for a list of GMT timezones and example cities.`;

        if (!args.length) {
            return message.reply(
                `Usage: \`${prefix}setbirthday MM/DD/YYYY GMT-5\` or \`${prefix}setbirthday MM/DD GMT+1\`\n` +
                `The year is optional. ${tzHelp}`
            );
        }
        if (args.length < 2) {
            return message.reply(`Please include your timezone too.\nExample: \`${prefix}setbirthday 04/20 GMT-5\`\n${tzHelp}`);
        }

        const result = await setBirthday({
            guildId: message.guild?.id ?? 'dm',
            user: message.author,
            dateInput: args[0],
            timezoneInput: args[1],
            timezoneHelp: `\n${tzHelp}`,
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
