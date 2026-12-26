const { deleteVc } = require('../../features/voicemaster');
const { fail } = require('../../ui');

module.exports = {
    name: 'dvc',
    aliases: ['deletevc'],
    async execute(message) {
        const result = deleteVc(message.member);
        await message.reply(result.error ? fail(result.error) : result.content);
        return result.after?.();
    },
};
