const { deleteVc } = require('../../features/voicemaster');

module.exports = {
    name: 'dvc',
    aliases: ['deletevc'],
    async execute(message) {
        const result = deleteVc(message.member);
        await message.reply(result.error ?? result.content);
        return result.after?.();
    },
};
