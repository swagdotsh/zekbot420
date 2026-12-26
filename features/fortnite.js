const axios = require('axios');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } = require('discord.js');
const { fail } = require('../ui');

const PAGE_SIZE = 10;
const SECTIONS = ['featured', 'daily'];
const RARITY_COLORS = {
    common: 0x9d9d9d,
    uncommon: 0x3fc95a,
    rare: 0x4d94ff,
    epic: 0xa855f7,
    legendary: 0xf5a623,
    mythic: 0xf7d700,
    exotic: 0x87f0c4,
};

function shopEmbed(items, page, totalPages, date, section) {
    const pageItems = items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    return {
        color: RARITY_COLORS[items[0]?.rarity] || 0x1dbfff,
        title: `🛒 Fortnite Item Shop — ${date}`,
        fields: [{
            name: section === 'daily' ? '📅 Daily' : '⭐ Featured',
            value: pageItems.map((i) => `**${i.name}** — ${i.readableType} • ${i.price} V-Bucks`).join('\n'),
        }],
        footer: { text: `Page ${page + 1}/${totalPages} • Powered by fnbr.co` },
        timestamp: new Date(),
    };
}

function shopButtons(page, totalPages) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('prev').setEmoji('⬅️').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
        new ButtonBuilder().setCustomId('next').setEmoji('➡️').setStyle(ButtonStyle.Secondary).setDisabled(page === totalPages - 1),
        new ButtonBuilder().setCustomId('close').setEmoji('✖️').setStyle(ButtonStyle.Danger)
    );
}

async function sendItemShop({ section = 'featured', ownerId, send }) {
    let shop;
    try {
        const res = await axios.get('https://fnbr.co/api/shop', { headers: { 'x-api-key': process.env.FNBR_API_KEY }, timeout: 15000 });
        shop = res.data.data;
    } catch (err) {
        console.error(err.response?.data || err.message);
        return send(fail('Failed to fetch the item shop. Try again later.'));
    }

    const shopDate = new Date(shop.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    const items = (section === 'daily' ? shop.daily : shop.featured) || [];
    if (!items.length) return send(fail('No items found for that section.'));

    let page = 0;
    const totalPages = Math.ceil(items.length / PAGE_SIZE);
    const view = () => ({ embeds: [shopEmbed(items, page, totalPages, shopDate, section)], components: totalPages > 1 ? [shopButtons(page, totalPages)] : [] });
    const reply = await send(view());
    if (totalPages <= 1) return reply;

    const collector = reply.createMessageComponentCollector({ time: 60_000 });
    collector.on('collect', async (i) => {
        if (i.user.id !== ownerId) return i.reply({ content: fail('Only the person who ran this command can use these buttons.'), flags: MessageFlags.Ephemeral }).catch(() => {});
        if (i.customId === 'close') {
            await i.update({ components: [] }).catch(() => {});
            return collector.stop('closed');
        }
        if (i.customId === 'prev') page = Math.max(page - 1, 0);
        if (i.customId === 'next') page = Math.min(page + 1, totalPages - 1);
        await i.update(view()).catch(() => {});
    });
    collector.on('end', () => reply.edit({ components: [] }).catch(() => {}));
    return reply;
}

const ACCOUNT_TYPES = ['epic', 'psn', 'xbl'];
const TIME_WINDOWS = ['season', 'lifetime'];

const localeOr = (value) => value?.toLocaleString() ?? 'N/A';

async function fnStatsReply(name, accountType = 'epic', timeWindow = 'lifetime') {
    try {
        const res = await axios.get('https://fortnite-api.com/v2/stats/br/v2', {
            headers: { Authorization: process.env.FORTNITE_API_KEY },
            params: { name, accountType, timeWindow },
            timeout: 15000,
        });
        const { account, battlePass, stats } = res.data.data;
        const overall = stats?.all?.overall;
        if (!overall) return fail(`No stats found for **${name}**.`);

        const window = timeWindow.charAt(0).toUpperCase() + timeWindow.slice(1);
        return {
            embeds: [new EmbedBuilder()
                .setColor('#8b5cf6')
                .setTitle(`📊 ${account.name}'s Fortnite Stats`)
                .setDescription(`**Platform:** ${accountType.toUpperCase()} • **Window:** ${window} • **Battle Pass Level:** ${battlePass?.level ?? 'N/A'}`)
                .addFields(
                    { name: '🏆 Wins', value: localeOr(overall.wins), inline: true },
                    { name: '💀 Kills', value: localeOr(overall.kills), inline: true },
                    { name: '🎯 K/D', value: overall.kd?.toFixed(2) ?? 'N/A', inline: true },
                    { name: '🎮 Matches', value: localeOr(overall.matches), inline: true },
                    { name: '📈 Win Rate', value: overall.winRate != null ? `${overall.winRate.toFixed(1)}%` : 'N/A', inline: true },
                    { name: '⏱️ Minutes Played', value: localeOr(overall.minutesPlayed), inline: true }
                )
                .setFooter({ text: 'Powered by fortnite-api.com' })
                .setTimestamp()],
        };
    } catch (err) {
        const status = err.response?.status;
        if (status === 404) return fail(`Player **${name}** not found.`);
        if (status === 403) return fail('Stats are private for this account.');
        console.error(err.response?.data || err.message);
        return fail('Failed to fetch stats. Try again later.');
    }
}

module.exports = { SECTIONS, ACCOUNT_TYPES, TIME_WINDOWS, sendItemShop, fnStatsReply };
