const { currentPrefix } = require('../../prefix');
const { validate, mangle } = require('../../features/badTranslate');

const SMIRK = ' <:smirk2:1498272372539785286>';

function parseRequest(args, replied) {
    const lower = (i) => args[i].toLowerCase();
    if (replied) {
        if (args.length === 0) return { source: 'auto', target: 'en', text: replied };
        if (args.length === 1) return { source: 'auto', target: lower(0), text: replied };
        return { source: lower(0), target: lower(1), text: replied };
    }
    if (args.length >= 3) return { source: lower(0), target: lower(1), text: args.slice(2).join(' ') };
    if (args.length >= 1) return { source: 'auto', target: 'en', text: args.join(' ') };
    return null;
}

module.exports = {
    name: 'badtranslate',
    cooldown: 8,
    aliases: ['bt'],
    async execute(message, args) {
        const reply = message.reference ? await message.channel.messages.fetch(message.reference.messageId) : null;
        const request = parseRequest(args, reply?.content);
        if (!request) {
            const p = currentPrefix();
            return message.reply(`Usage:\n\`${p}badtranslate [text]\`\n\`${p}badtranslate [source] [dest] [text]\`\n\`${p}badtranslate\` (reply)\n\`${p}badtranslate [dest]\` (reply)\n\`${p}badtranslate [source] [dest]\` (reply)`);
        }

        const error = validate(request, SMIRK);
        if (error) return message.reply(error);

        const loading = await message.channel.send('<a:spinbot420:1498959085427490937> Badly translating your message...');
        const result = await mangle(request);
        await loading.delete().catch(() => {});
        return message.reply(result.error ? `${result.error}${SMIRK}` : result);
    },
};
