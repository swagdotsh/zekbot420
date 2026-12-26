const { currentPrefix } = require('../../prefix');
const { ACCOUNT_TYPES, TIME_WINDOWS, fnStatsReply } = require('../../features/fortnite');
const { fail } = require('../../ui');

module.exports = {
    name: 'fnstats',
    cooldown: 5,
    aliases: ['fortnite', 'fnstat', 'fort'],
    async execute(message, args) {
        if (!args.length) return message.reply(`Usage: \`${currentPrefix()}fnstats <username> [epic/psn/xbl] [season/lifetime]\``);

        let accountType = 'epic';
        let timeWindow = 'lifetime';
        const nameArgs = [];
        for (const arg of args) {
            const lowered = arg.toLowerCase();
            if (ACCOUNT_TYPES.includes(lowered)) accountType = lowered;
            else if (TIME_WINDOWS.includes(lowered)) timeWindow = lowered;
            else nameArgs.push(arg);
        }

        const name = nameArgs.join(' ');
        if (!name) return message.reply(fail('Please provide a username.'));
        return message.reply(await fnStatsReply(name, accountType, timeWindow));
    },
};
