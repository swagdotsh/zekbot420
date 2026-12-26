const { PermissionFlagsBits } = require('discord.js');
const { currentPrefix } = require('../../prefix');
const { removeWarns } = require('../../features/warns');
const { fail } = require('../../ui');

function parsePositiveInt(s) {
    const n = Number.parseInt(String(s ?? ''), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
}

function parseWarnIdToken(token) {
    const raw = String(token ?? '').trim();
    const match = raw.match(/^(?:#|id:)?(\d+)$/i);
    return match ? parsePositiveInt(match[1]) : null;
}

function parseMode(args) {
    const mode = String(args[1] ?? '').trim().toLowerCase();
    if (mode === 'recent' || mode === 'last') {
        return { amount: parsePositiveInt(args[2]) ?? 1, note: args.slice(3).join(' ').trim() };
    }
    const warnId = parseWarnIdToken(args[1]);
    if (warnId != null) return { warnId, note: args.slice(2).join(' ').trim() };
    return { amount: 1, note: args.slice(1).join(' ').trim() };
}

module.exports = {
    name: 'unwarn',
    aliases: ['removewarn', 'delwarn', 'rmwarn'],
    async execute(message, args) {
        if (!message.guild) return;

        if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return message.reply('You do not have permission to unwarn members. <:smirk2:1498272372539785286>');
        }

        const target = message.mentions.members.first();
        if (!target) {
            const prefix = currentPrefix();
            return message.reply(
                'Mention a user to unwarn.\n' +
                'Examples:\n' +
                `\`${prefix}unwarn @user #3 optional note\` (remove warn ID #3)\n` +
                `\`${prefix}unwarn @user recent 2 optional note\` (remove 2 most recent warns)\n` +
                `\`${prefix}unwarn @user\` (remove 1 most recent warn)`
            );
        }
        if (target.id === message.author.id) return message.reply(fail("You can't unwarn yourself."));

        const result = await removeWarns({ client: message.client, guild: message.guild, target, moderator: message.author, ...parseMode(args) });
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
