const { vcInfo } = require('../../features/voicemaster');

module.exports = {
    name: 'vcinfo',
    aliases: ['vci'],
    async execute(message) {
        const channel = message.mentions.channels.first() ?? null;
        const result = vcInfo(message.member, channel?.isVoiceBased() ? channel : null);
        return message.reply(result.error ?? result);
    },
};
