const { seenReply } = require('../../features/lookups');
const { currentPrefix } = require('../../prefix');
const { fail } = require('../../ui');

module.exports = {
    name: 'seen',
    aliases: ['lastseen'],
    async execute(message, args) {
        if (!message.guild) return;
        const id = message.mentions.users.first()?.id ?? args[0]?.replace(/\D/g, '');
        const user = id ? await message.client.users.fetch(id).catch(() => null) : null;
        if (!user) return message.reply(fail(`Mention someone, like \`${currentPrefix()}seen @user\`.`));
        const result = await seenReply(message.guild, user);
        return message.reply(result.error ? fail(result.error) : { ...result, allowedMentions: { repliedUser: false } });
    },
};
