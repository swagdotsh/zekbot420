const { currentPrefix } = require('../../prefix');
const { PLATFORMS, r6StatsReply } = require('../../features/r6');
const { loading } = require('../../ui');

module.exports = {
    name: 'r6stats',
    cooldown: 5,
    aliases: ['r6', 'r6s'],
    description: 'Fetch Rainbow Six Siege stats for a player',
    async execute(message, args) {
        if (!args.length) return message.reply(`Usage: \`${currentPrefix()}r6stats <username> [pc|psn|xbox]\``);

        const platform = PLATFORMS.includes(args[args.length - 1].toLowerCase()) ? args.pop().toLowerCase() : 'pc';
        const status = await message.reply(loading('Fetching stats...'));
        return status.edit(await r6StatsReply(args.join(' '), platform));
    },
};
