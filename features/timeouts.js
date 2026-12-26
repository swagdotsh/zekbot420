const { EmbedBuilder } = require('discord.js');
const { logTimeout, logUntimeout } = require('../log');
const { canModerate } = require('../hierarchy');
const { UNIT_MS, parseSimpleDuration } = require('../duration');
const { sendPunishmentDm } = require('../punishmentMessages');

const SMIRK = '<:smirk2:1498272372539785286>';
const MAX_TIMEOUT_MS = 28 * UNIT_MS.d;

function noticeEmbed(guild, { title, description, fields }) {
    return new EmbedBuilder()
        .setColor(title === 'Timeout' ? '#ff9900' : '#00ff00')
        .setTitle(title)
        .setDescription(description)
        .addFields(fields)
        .setFooter({ text: `Server ID: ${guild.id}` })
        .setTimestamp();
}

const now = () => `<t:${Math.floor(Date.now() / 1000)}:R>`;

async function timeoutMember({ guild, member, moderator, target, durationText, reason }) {
    if (target.id === moderator.id) return { error: "You can't timeout yourself." };
    if (!target.moderatable) return { error: 'I can\'t timeout that user.' };
    if (!canModerate(member, target)) return { error: `You can't timeout someone with the same or higher role than you. ${SMIRK}` };

    const ms = parseSimpleDuration(durationText, 'mhd');
    if (!ms) return { error: 'Please provide a valid duration for the timeout, for example `1m`, `1h`, or `1d`.' };
    if (ms > MAX_TIMEOUT_MS) return { error: 'Timeouts can be at most 28 days.' };

    try {
        await target.timeout(ms, reason);
        await sendPunishmentDm(target, 'timeout', { guild, user: target.user, moderator, reason, duration: durationText }, noticeEmbed(guild, {
            title: 'Timeout',
            description: `You have been timed out in **${guild.name}**.`,
            fields: [
                { name: 'Muted By', value: moderator.tag, inline: true },
                { name: 'Muted At', value: now(), inline: true },
                { name: 'Reason', value: reason, inline: false },
                { name: 'Duration', value: durationText, inline: true },
            ],
        }));
        await logTimeout(null, guild, target, moderator, reason, durationText);
        return { content: '<:timeout:1370370278873497710>' };
    } catch (err) {
        console.error(err);
        return { error: 'There was an error executing the timeout.' };
    }
}

async function untimeoutMember({ guild, moderator, target }) {
    if (target.id === moderator.id) return { error: "You can't untimeout yourself." };
    if (!target.communicationDisabledUntil) return { error: `**${target.user.tag}** is not currently timed out.` };

    try {
        await target.timeout(null);
        await target.send({
            embeds: [noticeEmbed(guild, {
                title: 'Timeout Removed',
                description: `Your timeout has been removed in **${guild.name}**.`,
                fields: [
                    { name: 'Unmuted By', value: moderator.tag, inline: true },
                    { name: 'Unmuted On', value: now(), inline: true },
                ],
            })],
        }).catch((err) => console.error('Error sending untimeout DM:', err));
        await logUntimeout(null, guild, target, moderator);
        return { content: '👍' };
    } catch (err) {
        console.error(err);
        return { error: 'There was an error removing the timeout.' };
    }
}

module.exports = { timeoutMember, untimeoutMember };
