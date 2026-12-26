const { currentPrefix } = require('../../prefix');
const {PermissionFlagsBits, ChannelType} = require('discord.js');
const { fail } = require('../../ui');

const BOT_DEVELOPERS = [
    '495635279387033603'
];

module.exports = {
    name: 'echo',
    async execute(message, args) {
        const isBotDeveloper = BOT_DEVELOPERS.includes(message.author.id);
        const canManageServer = message.member.permissions.has(PermissionFlagsBits.ManageGuild);

        if (!canManageServer && !isBotDeveloper) {
            return message.reply(fail('You need **Manage Server** to use this command.'));
        }

        if (!args.length) {
            return message.reply(`Usage: \`${currentPrefix() || ','}echo [text] [channel]\``);
        }

        let targetChannel = message.channel;
        let echoArgs = [...args];

        const possibleChannel = echoArgs[echoArgs.length - 1];
        const channelId = possibleChannel?.match(/^<#(\d+)>$/)?.[1] || possibleChannel;

        const foundChannel = message.guild.channels.cache.get(channelId);

        if (
            foundChannel &&
            [
                ChannelType.GuildText,
                ChannelType.GuildAnnouncement,
            ].includes(foundChannel.type)
        ) {
            targetChannel = foundChannel;
            echoArgs.pop();
        }

        const text = echoArgs.join(' ');

        if (!text) {
            return message.reply(fail('Give me something to echo.'));
        }

        const perms = message.member.permissionsIn(targetChannel);
        if (!perms.has(PermissionFlagsBits.SendMessages)) {
            return message.reply(fail(`You can't send messages in ${targetChannel}.`));
        }

        const allowedMentions = perms.has(PermissionFlagsBits.MentionEveryone) ? undefined : { parse: ['users'] };

        await targetChannel.send({ content: text, allowedMentions });
    },
};