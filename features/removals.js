const { EmbedBuilder } = require('discord.js');
const { logBan, logKick } = require('../log');
const { canModerate } = require('../hierarchy');
const { sendPunishmentDm } = require('../punishmentMessages');
const { appealComponents } = require('../appeals');

const SMIRK = '<:smirk2:1498272372539785286>';

const ACTIONS = {
    ban: {
        allowed: (target) => target.bannable,
        title: 'Ban',
        past: 'banned',
        fields: ['Banned By', 'Banned At'],
        apply: (target, reason) => target.ban({ reason }),
        log: (guild, target, moderator, reason) => logBan(null, guild, target, moderator, reason),
    },
    kick: {
        allowed: (target) => target.kickable,
        title: 'Kick',
        past: 'kicked',
        fields: ['Mod', 'Kicked on'],
        apply: (target, reason) => target.kick(reason),
        log: (guild, target, moderator, reason) => logKick(null, guild, target.user, moderator, reason),
    },
};

async function removeMember(kind, { guild, member, moderator, target, reason }) {
    const action = ACTIONS[kind];
    if (!action.allowed(target)) return { error: `I can't ${kind} that user.` };
    if (!canModerate(member, target)) return { error: `You can't ${kind} someone with the same or higher role than you. ${SMIRK}` };

    const [byLabel, atLabel] = action.fields;
    const fallback = new EmbedBuilder()
        .setColor('#ff0000')
        .setTitle(action.title)
        .setDescription(`You've been ${action.past} from **${guild.name}**.`)
        .addFields(
            { name: byLabel, value: moderator.tag, inline: true },
            { name: atLabel, value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
            { name: 'Reason', value: reason, inline: false }
        )
        .setFooter({ text: `Server ID: ${guild.id}` })
        .setTimestamp();
    const components = kind === 'ban' ? await appealComponents(guild) : [];
    await sendPunishmentDm(target, kind, { guild, user: target.user, moderator, reason }, fallback, { components });

    try {
        await action.apply(target, reason);
    } catch (err) {
        console.error(err);
        return { error: `Failed to ${kind} the user.` };
    }
    await action.log(guild, target, moderator, reason);
    return { content: '✌️' };
}

module.exports = { ACTIONS, removeMember };
