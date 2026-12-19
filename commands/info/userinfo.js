const { userInfoReply } = require('../../features/lookups');

module.exports = {
    name: 'userinfo',
    aliases: ['ui', 'whois'],
    async execute(message, args) {
        const id = message.mentions.users.first()?.id ?? args[0]?.replace(/\D/g, '');
        const user = (id && await message.client.users.fetch(id).catch(() => null)) || message.author;
        return message.reply(await userInfoReply(user, message.guild));
    },
};
