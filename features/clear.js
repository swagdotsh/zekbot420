const { ok, fail } = require('../ui');

const transcript = (messages) => messages.map((msg) => `[${msg.author.tag}] (${msg.createdAt}): ${msg.content}`).join('\n');

function clearedText(cleared, found) {
    if (!cleared) return fail(found ? 'Those messages are older than 14 days, so Discord won\'t let me clear them.' : 'There are no messages to clear.');
    const skipped = found - cleared;
    return ok(`Cleared ${cleared} message${cleared === 1 ? '' : 's'}.`) +
        (skipped > 0 ? `\n-# Skipped ${skipped} older than 14 days, Discord won't let me clear those.` : '');
}

module.exports = { clearedText, transcript };
