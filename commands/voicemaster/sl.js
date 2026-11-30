const { currentPrefix } = require('../../prefix');
const { setLimit } = require('../../features/voicemaster');

module.exports = {
    name: 'sl',
    aliases: ['setlimit', 'setvcuserlimit'],
    async execute(message, args) {
        const limit = args[0] ? Number(args[0]) : 0;
        const result = await setLimit(message.member, Number.isNaN(limit) ? -1 : limit, `\`${currentPrefix()}sl\``);
        return message.reply(result.error ?? result.content);
    },
};
