const { currentPrefix } = require('../../prefix');
const { toggleLock } = require('../../features/voicemaster');
const { fail } = require('../../ui');

module.exports = {
    name: 'lvc',
    aliases: ['lockvc'],
    async execute(message) {
        const result = await toggleLock(message.member, `\`${currentPrefix()}lvc\``);
        return message.reply(result.error ? fail(result.error) : result.content);
    },
};
