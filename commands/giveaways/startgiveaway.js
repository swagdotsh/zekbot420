const { currentPrefix } = require('../../prefix');
const { startGiveaway } = require('../../features/giveaways');
const { fail } = require('../../ui');

module.exports = {
    name: 'startgiveaway',
    aliases: ['sg', 'giveaway'],
    async execute(message, args) {
        if (!message.member.permissions.has('ModerateMembers')) {
            return message.reply('You need mod permissions to start a giveaway. <:smirk2:1498272372539785286>');
        }

        const prefix = currentPrefix();
        const usage = `Usage: \`${prefix}startgiveaway <duration> <dm:yes/no> <#channel> <title...>\`\nExample: \`${prefix}startgiveaway 1h dm:yes #giveaways Free Nitro\``;
        const dmArg = args[1]?.toLowerCase();
        if (args.length < 4 || !['dm:yes', 'dm:no'].includes(dmArg)) return message.reply(usage);

        const channel = message.mentions.channels.find((c) => c.guildId === message.guild.id);
        if (!channel) return message.reply(fail('Please mention a valid channel.'));

        const result = await startGiveaway({
            guild: message.guild,
            channel,
            moderator: message.author,
            title: args.slice(3).join(' '),
            durationText: args[0],
            dmWinner: dmArg === 'dm:yes',
        });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
