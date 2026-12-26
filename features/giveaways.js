const { sql } = require('../db');
const { endGiveaway, enterButtonRow } = require('../events/giveawayManager');
const { notifyDue } = require('../dueScheduler');
const { parseSimpleDuration } = require('../duration');
const { ok } = require('../ui');

const relative = (date) => `<t:${Math.floor(date.getTime() / 1000)}:R>`;

async function findActiveGiveaway(guildId, id) {
    const [giveaway] = await sql`SELECT * FROM giveaways WHERE id = ${id} AND guild_id = ${guildId}`;
    if (!giveaway) return { error: `No giveaway found with ID **${id}**.` };
    if (giveaway.ended) return { error: 'That giveaway has already ended.' };
    return { giveaway };
}

async function startGiveaway({ guild, channel, moderator, title, durationText, dmWinner }) {
    const duration = parseSimpleDuration(String(durationText ?? '').toLowerCase(), 'smhd');
    if (!duration) return { error: 'Invalid duration. Use format like `10m`, `2h`, or `1d`.' };
    if (!title) return { error: 'Giveaway title cannot be empty.' };

    const endsAt = new Date(Date.now() + duration);
    const [row] = await sql`
        INSERT INTO giveaways (guild_id, channel_id, title, ends_at, dm_winner, created_by)
        VALUES (${guild.id}, ${channel.id}, ${title}, ${endsAt}, ${dmWinner}, ${moderator.id})
        RETURNING id
    `;
    const msg = await channel.send({
        embeds: [{
            color: 0x5865f2,
            title: `🎉 ${title}`,
            description: `Click the button below to enter!\n\n**Ends:** ${relative(endsAt)}`,
            footer: { text: `Giveaway ID: ${row.id} • Started by ${moderator.tag}` },
        }],
        components: [enterButtonRow(row.id)],
    }).catch(() => null);
    if (!msg) {
        await sql`DELETE FROM giveaways WHERE id = ${row.id}`;
        return { error: `I couldn't post in ${channel}. Check that I have \`Send Messages\` and \`Embed Links\` there.` };
    }
    await sql`UPDATE giveaways SET message_id = ${msg.id} WHERE id = ${row.id}`;
    notifyDue('giveaways', endsAt);

    return { content: ok(`Giveaway **${title}** started in ${channel}! Ends ${relative(endsAt)}.`) };
}

async function endGiveawayEarly(client, giveaway) {
    const { id } = giveaway;
    await endGiveaway(client, giveaway);
    const [ended] = await sql`SELECT winner_id FROM giveaways WHERE id = ${id}`;
    return {
        content: ended?.winner_id
            ? `Giveaway **${giveaway.title}** ended. Winner: <@${ended.winner_id}>`
            : `Giveaway **${giveaway.title}** ended with no winner.`,
        allowedMentions: { parse: [] },
    };
}

async function cancelGiveaway(guild, id) {
    const found = await findActiveGiveaway(guild.id, id);
    if (found.error) return found;
    const { giveaway } = found;

    await sql`DELETE FROM giveaways WHERE id = ${id}`;
    const channel = guild.channels.cache.get(giveaway.channel_id);
    const msg = channel && giveaway.message_id ? await channel.messages.fetch(giveaway.message_id).catch(() => null) : null;
    await msg?.edit({
        embeds: [{ color: 0xed4245, title: `❌ ${giveaway.title}`, description: 'This giveaway was cancelled.', footer: { text: `Giveaway ID: ${id}` } }],
        components: [enterButtonRow(id, true)],
    }).catch(() => {});

    return { content: ok(`Giveaway **${giveaway.title}** has been deleted. No winner was picked.`) };
}

module.exports = { findActiveGiveaway, startGiveaway, endGiveawayEarly, cancelGiveaway };
