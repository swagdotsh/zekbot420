const { findInMessage, recentInChannel } = require('../../features/mediaInput');

async function mediaFromMessage(message, args, test) {
    const found = await findInMessage(message, test);
    if (found) return found;
    const link = args.find((arg) => /^https?:\/\//i.test(arg));
    if (link) return { url: link.replace(/^<|>$/g, ''), name: link.split('/').pop().split('?')[0] || 'file', size: null, contentType: null, duration: null };
    return recentInChannel(message.channel, test);
}

module.exports = { mediaFromMessage };
