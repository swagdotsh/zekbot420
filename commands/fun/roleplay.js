const { ACTIONS, EMOTES, actionReply, emoteReply } = require('../../roleplay');
const { fail } = require('../../ui');

const TAKEN = new Set(['kick']);
const PREFIX_NAMES = { kickrp: 'kick' };

module.exports = {
    name: 'roleplay',
    aliases: [...Object.keys(ACTIONS).filter((name) => !TAKEN.has(name)), ...Object.keys(PREFIX_NAMES), ...Object.keys(EMOTES)],
    async execute(message, args) {
        const used = message.content.slice((message.prefix ?? '').length).trim().split(/\s+/)[0].toLowerCase();
        const invoked = used === 'roleplay' ? args.shift()?.toLowerCase() : used;
        const action = PREFIX_NAMES[invoked] ?? invoked;

        if (EMOTES[action]) {
            const result = await emoteReply(action, { user: message.author, member: message.member });
            return message.reply(result.error ? fail(result.error) : result);
        }
        if (!ACTIONS[action]) {
            return message.reply(`Try one of: ${Object.keys(ACTIONS).map((a) => (TAKEN.has(a) ? `${a}rp` : a)).join(', ')}`);
        }

        const id = message.mentions.users.first()?.id ?? args[0]?.replace(/\D/g, '');
        const target = id ? await message.client.users.fetch(id).catch(() => null) : null;
        const targetMember = target && message.guild ? await message.guild.members.fetch(target.id).catch(() => null) : null;
        const result = await actionReply(action, { user: message.author, member: message.member, target, targetMember, botId: message.client.user.id });
        return message.reply(result.error ? fail(result.error) : { ...result, allowedMentions: { ...result.allowedMentions, repliedUser: false } });
    },
};
