const { setAfk } = require('./../../events/afkStore');
const { ok } = require('../../ui');

module.exports = {
    name: 'afk',
    aliases: ['away', 'awayfromkeyboard'],
    description: 'Set yourself as AFK',
    async execute(message, args) {
        const reason = (args.join(' ').trim() || 'No reason provided.').slice(0, 500);
        const startedAt = Date.now();

        setAfk(message.guild.id, message.author.id, {
            reason,
            startedAt,
        });

        await message.reply({
            content: ok(`Your AFK has been set to ${reason}.`),
            allowedMentions: {
                parse: [],
                repliedUser: false,
            },
        });
    },
};