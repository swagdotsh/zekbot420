const { ChannelType } = require('discord.js');
const { currentPrefix } = require('../../../prefix');
const { createChannelPermissionError, createTextChannel } = require('../../../features/channels');
const { fail } = require('../../../ui');

function findRole(guild, input) {
    if (!input) return null;
    return guild.roles.cache.get(input.replace(/[<@&>]/g, ''))
        || guild.roles.cache.find((r) => r.name.toLowerCase() === input.toLowerCase())
        || null;
}

module.exports = {
    name: 'channel',
    aliases: ['createchannel', 'cc'],
    async execute(message, args) {
        if (!message.guild) return;

        const denied = createChannelPermissionError(message.member);
        if (denied) return message.reply(denied);
        if (!args.length) {
            return message.reply(`Usage: \`${currentPrefix() || ','}channel [channel-name] [optional category ID] [optional role mention/id/name]\``);
        }

        const found = args[1] ? message.guild.channels.cache.get(args[1]) : null;
        const category = found?.type === ChannelType.GuildCategory ? found : null;
        const role = findRole(message.guild, args.slice(category ? 2 : 1).join(' '));
        if (args[1] && !category && !role) return message.reply(fail('I could not find that category or role.'));

        const result = await createTextChannel({ guild: message.guild, name: args[0], category, role });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
