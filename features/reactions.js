const { PermissionFlagsBits } = require('discord.js');

const SMIRK = '<:smirk2:1498272372539785286>';
const CUSTOM_EMOJI_REGEX = /^<a?:\w+:(\d+)>$/;
const UNICODE_EMOJI_REGEX = /\p{Extended_Pictographic}/u;

function permissionError(member, botPermission, botMessage) {
    if (!member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        return `You need the \`Manage Messages\` permission to use this command. ${SMIRK}`;
    }
    if (botPermission && !member.guild.members.me.permissions.has(botPermission)) return `${botMessage} ${SMIRK}`;
    return null;
}

function parseEmoji(guild, input, verb) {
    const custom = input.match(CUSTOM_EMOJI_REGEX);
    if (custom) {
        return guild.emojis.cache.has(custom[1])
            ? { key: custom[1] }
            : { error: `I can't ${verb} that emoji because it's not in ${guild.name}. ${SMIRK}` };
    }
    return UNICODE_EMOJI_REGEX.test(input) ? { key: input } : { error: `That does not look like a valid emoji. ${SMIRK}` };
}

async function fetchTarget(channel, { replyId, messageId, usage }) {
    if (replyId) {
        const message = await channel.messages.fetch(replyId).catch(() => null);
        return message ? { message } : { error: `I could not find the message you replied to. ${SMIRK}` };
    }
    if (!messageId) return { error: usage };
    const message = await channel.messages.fetch(messageId).catch(() => null);
    return message ? { message } : { error: `I could not find a message with that ID in this channel. ${SMIRK}` };
}

async function run({ member, channel, emoji, verb, botPermission, botMessage, target, action, failure }) {
    const denied = permissionError(member, botPermission, botMessage);
    if (denied) return { error: denied };

    let key = null;
    if (verb) {
        if (!emoji) return { error: target.usage };
        const parsed = parseEmoji(member.guild, emoji, verb);
        if (parsed.error) return parsed;
        key = parsed.key;
    }

    const found = await fetchTarget(channel, target);
    if (found.error) return found;

    try {
        return await action(found.message, key);
    } catch (err) {
        console.error(err);
        return { error: failure };
    }
}

const addReaction = (options) => run({
    ...options,
    verb: 'add',
    botPermission: PermissionFlagsBits.AddReactions,
    botMessage: 'I need the `Add Reactions` permission to do that.',
    failure: `I can't add that emoji because it's not in ${options.member.guild.name}. ${SMIRK}`,
    action: async (message) => {
        await message.react(options.emoji);
        return { content: '✅ Reaction added.' };
    },
});

const removeBotReaction = (options) => run({
    ...options,
    verb: 'remove',
    failure: `Failed to remove that reaction. ${SMIRK}`,
    action: async (message, key) => {
        const reaction = message.reactions.cache.get(key) || message.reactions.cache.find((r) => r.emoji.toString() === options.emoji);
        if (!reaction) return { error: `That reaction is not on the message. ${SMIRK}` };
        const botId = message.client.user.id;
        if (!(await reaction.users.fetch()).has(botId)) return { error: `I did not add that reaction to the message. ${SMIRK}` };
        await reaction.users.remove(botId);
        return { content: '✅ Reaction removed.' };
    },
});

const removeAllReactions = (options) => run({
    ...options,
    botPermission: PermissionFlagsBits.ManageMessages,
    botMessage: 'I need the `Manage Messages` permission to remove all reactions.',
    failure: `Failed to remove all reactions from that message. ${SMIRK}`,
    action: async (message) => {
        await message.reactions.removeAll();
        return { content: '✅ Removed all reactions from that message.' };
    },
});

module.exports = { addReaction, removeBotReaction, removeAllReactions };
