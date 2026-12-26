const { EmbedBuilder } = require('discord.js');
const { logWarn, logUnwarn } = require('../log');
const { readJson, updateJson } = require('../jsonStore');
const { guildFile } = require('../paths');
const { sendPunishmentDm } = require('../punishmentMessages');

const warnsPath = (guildId) => guildFile(guildId, 'warns.json');
const unixNow = () => Math.floor(Date.now() / 1000);
const clamp = (text, max = 1024) => (text.length <= max ? text : `${text.slice(0, max - 3)}...`);

async function readWarns(guildId) {
    const data = await readJson(warnsPath(guildId), {}).catch(() => ({}));
    return data && typeof data === 'object' ? data : {};
}

async function listWarns(guildId, userId) {
    const store = await readWarns(guildId);
    return Array.isArray(store[userId]) ? store[userId] : [];
}

async function dm(target, embed, label) {
    try {
        await target.send({ embeds: [embed] });
    } catch (err) {
        console.error(`Error sending ${label} DM:`, err);
    }
}

async function addWarn({ client, guild, target, moderator, reason }) {
    const entry = { moderatorId: moderator.id, moderatorTag: moderator.tag, reason, timestamp: Date.now() };
    const store = await updateJson(warnsPath(guild.id), {}, (current) => {
        if (!Array.isArray(current[target.id])) current[target.id] = [];
        current[target.id].push(entry);
    });
    const count = store[target.id].length;

    await sendPunishmentDm(target, 'warn', { guild, user: target.user, moderator, reason, warns: count }, new EmbedBuilder()
        .setColor('#ffcc00')
        .setTitle('Warning')
        .setDescription(`You have been warned in **${guild.name}**.`)
        .addFields(
            { name: 'Warned By', value: moderator.tag, inline: true },
            { name: 'Warned At', value: `<t:${unixNow()}:R>`, inline: true },
            { name: 'Reason', value: clamp(reason), inline: false },
            { name: 'Total Warnings', value: String(count), inline: true }
        )
        .setFooter({ text: `Server ID: ${guild.id}` })
        .setTimestamp());

    await logWarn(client, guild, target.user, moderator, reason, count);
    return `👍 **Warned ${target.user.tag} for**: *${reason}*\n-# ${target.user.tag} is on ${count} warning${count === 1 ? '' : 's'}.`;
}

async function removeWarns({ client, guild, target, moderator, warnId = null, amount = 1, note = '' }) {
    const userId = target.id;
    let outcome = null;

    await updateJson(warnsPath(guild.id), {}, (current) => {
        const list = Array.isArray(current[userId]) ? current[userId] : [];
        if (!list.length) {
            outcome = { error: `**${target.user.tag}** has no warnings to remove.` };
            return;
        }
        if (warnId != null && (warnId < 1 || warnId > list.length)) {
            outcome = { error: `That warn ID is out of range. **${target.user.tag}** has **${list.length}** warning(s).` };
            return;
        }
        const removed = warnId != null
            ? list.splice(warnId - 1, 1)
            : list.splice(Math.max(0, list.length - amount), amount);
        if (list.length) current[userId] = list;
        else delete current[userId];
        outcome = { removedCount: removed.length, newCount: list.length };
    });

    if (outcome.error) return outcome;
    const { removedCount, newCount } = outcome;

    await dm(target, new EmbedBuilder()
        .setColor('#43b581')
        .setTitle('Warning Removed')
        .setDescription(`A warning has been removed in **${guild.name}**.`)
        .addFields(
            { name: 'Removed By', value: moderator.tag, inline: true },
            { name: 'Removed At', value: `<t:${unixNow()}:R>`, inline: true },
            warnId != null
                ? { name: 'Removed Warn ID', value: `#${warnId}`, inline: true }
                : { name: 'Warnings Removed', value: String(removedCount), inline: true },
            { name: 'Total Warnings Now', value: String(newCount), inline: true },
            ...(note ? [{ name: 'Note', value: note.slice(0, 1024), inline: false }] : [])
        )
        .setFooter({ text: `Server ID: ${guild.id}` })
        .setTimestamp(), 'unwarn');

    const modeLabel = warnId != null ? `id:${warnId}` : `recent:${amount}`;
    await logUnwarn(client, guild, target.user, moderator, removedCount, newCount, note || null, modeLabel);

    const label = warnId != null ? `warn **#${warnId}**` : `**${removedCount}** warning(s)`;
    return { content: `👍 Removed ${label} from **${target.user.tag}**.\n-# ${target.user.tag} is at **${newCount}** warning${newCount === 1 ? '' : 's'}.` };
}

async function warningsReply(guild, user) {
    const list = await listWarns(guild.id, user.id);
    const total = list.length;
    if (!total) return { content: `**${user.tag}** has no warnings.` };

    const lines = list.slice(-10).reverse().map((w, idx) => {
        const when = w?.timestamp ? `<t:${Math.floor(w.timestamp / 1000)}:R>` : 'Unknown time';
        const reason = String(w?.reason ?? 'No reason specified');
        const shown = reason.length > 300 ? `${reason.slice(0, 300)}…` : reason;
        return `**#${total - idx}** • ${when}\n**Mod:** ${w?.moderatorTag ?? 'Unknown mod'}\n**Reason:** ${shown}`;
    });

    return {
        embeds: [new EmbedBuilder()
            .setColor('#ffcc00')
            .setTitle('Warnings History')
            .setDescription(`**User:** ${user.tag}\n**Total Warnings:** ${total}\n\n${lines.join('\n\n')}`)
            .setFooter({ text: `Server ID: ${guild.id}` })
            .setTimestamp()],
    };
}

module.exports = { warnsPath, readWarns, listWarns, addWarn, removeWarns, warningsReply };
