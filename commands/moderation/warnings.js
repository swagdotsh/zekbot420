const { PermissionFlagsBits } = require('discord.js');
const { warningsReply } = require('../../features/warns');
const { fail } = require('../../ui');

const isSnowflake = (str) => /^\d{15,22}$/.test(String(str ?? '').trim());

module.exports = {
    name: 'warnings',
    aliases: ['warns', 'warnhistory', 'wh'],
    async execute(message, args) {
        if (!message.guild) return;

        const mentioned = message.mentions.users.first() ?? null;
        const rawId = isSnowflake(args[0]) ? String(args[0]).trim() : null;
        const targetUser = mentioned
            ?? (rawId ? await message.client.users.fetch(rawId).catch(() => null) : message.author);

        if (!targetUser) return message.reply(fail('Could not find that user. Try mentioning them or using their user ID.'));

        if (targetUser.id !== message.author.id && !message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return message.reply("You don't have permission to view other users' warnings. <:smirk2:1498272372539785286>");
        }

        return message.reply(await warningsReply(message.guild, targetUser));
    },
};
