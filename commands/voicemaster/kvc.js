const { kick } = require('../../features/voicemaster');
const { fail } = require('../../ui');

function targetMember(message, args) {
    const raw = args[0]?.replace(/[<@!>]/g, '');
    return message.mentions.members.first() ?? (raw ? message.guild.members.cache.get(raw) : null) ?? null;
}

module.exports = {
    name: 'kvc',
    aliases: ['kickvc'],
    async execute(message, args) {
        const result = await kick(message.member, targetMember(message, args), 'Please mention a user or provide their user ID.');
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
