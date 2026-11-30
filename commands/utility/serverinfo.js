const { serverInfoEmbed } = require('../../features/info');

module.exports = {
    name: 'serverinfo',
    aliases: ['si', 'guildinfo'],
    async execute(message) {
        if (!message.guild) return;
        return message.channel.send({ embeds: [await serverInfoEmbed(message.guild)] });
    },
};
