const { R6Client } = require('r6-data.js');
const { EmbedBuilder } = require('discord.js');
const { fail } = require('../ui');

const r6 = new R6Client({ apiKey: process.env.R6DATA_API_KEY });

const PLATFORM_TYPES = { pc: 'uplay', psn: 'psn', xbox: 'xbl' };
const DIVISIONS = ['V', 'IV', 'III', 'II', 'I'];
const TIERS = [
    ['Copper', '<:copperr6:1501983130872188999>'],
    ['Bronze', '<:bronzer6:1501983131958251652>'],
    ['Silver', '<:silverr6:1501983132935520378>'],
    ['Gold', '<:goldr6:1501983129123164252>'],
    ['Platinum', '<:platr6:1501983134382686379>'],
    ['Emerald', '<:emr6:1501983135850565712>'],
    ['Diamond', '<:diamr6:1501983126296199168>'],
];

const RANKS = [
    { name: 'Unranked', emoji: '<:unrr6:1501983341308547152>' },
    ...TIERS.flatMap(([tier, emoji]) => DIVISIONS.map((division) => ({ name: `${tier} ${division}`, emoji }))),
    { name: 'Champion', emoji: '<:champr6:1501983127768141844>' },
];

const rankLabel = (rank, points) => `${RANKS[rank]?.emoji ?? ''} ${RANKS[rank]?.name ?? 'Unknown'} (${points} RP)`;

function boardStats(profile, id) {
    const boards = profile?.stats?.platform_families_full_profiles?.[0]?.board_ids_full_profiles ?? [];
    const full = boards.find((b) => b.board_id === id)?.full_profiles?.[0];
    return full?.profile && full?.season_statistics ? { ...full.profile, ...full.season_statistics } : null;
}

async function r6StatsReply(username, platform = 'pc') {
    try {
        const profile = await r6.players.getProfile({ nameOnPlatform: username, platformType: PLATFORM_TYPES[platform] ?? 'uplay' });
        const account = profile?.account ?? {};
        const ranked = boardStats(profile, 'ranked');
        const src = ranked ?? boardStats(profile, 'casual');
        if (!src) return fail(`No stats found for **${username}**.`);

        const totalMatches = src.wins + src.losses + (src.abandons ?? src.abandon ?? 0);
        const kd = src.deaths > 0 ? (src.kills / src.deaths).toFixed(2) : src.kills.toString();
        const winRate = totalMatches > 0 ? `${((src.wins / totalMatches) * 100).toFixed(1)}%` : 'N/A';

        const embed = new EmbedBuilder()
            .setColor('#f99e1a')
            .setTitle(`${username}'s R6 Stats`)
            .setDescription(`**Platform:** ${platform.toUpperCase()} • **Mode:** ${ranked ? 'Ranked' : 'Casual'} • **Account Level:** ${account.level ?? 'N/A'}`)
            .addFields(
                { name: 'Rank', value: rankLabel(src.rank, src.rank_points), inline: true },
                { name: 'Peak', value: rankLabel(src.max_rank, src.max_rank_points), inline: true },
                { name: 'Matches', value: totalMatches.toLocaleString(), inline: true },
                { name: 'Wins', value: src.wins.toLocaleString(), inline: true },
                { name: 'Kills', value: src.kills.toLocaleString(), inline: true },
                { name: 'K/D', value: kd, inline: true },
                { name: 'Win Rate', value: winRate, inline: true }
            )
            .setFooter({ text: 'Powered by r6.arenyze.com' })
            .setTimestamp();
        if (account.profilePicture) embed.setThumbnail(account.profilePicture);

        return { content: '', embeds: [embed] };
    } catch (err) {
        console.error(err);
        if (err?.message?.includes('not found') || err?.status === 404) return fail(`Player **${username}** not found.`);
        return fail('Failed to fetch stats. Try again later.');
    }
}

module.exports = { PLATFORMS: Object.keys(PLATFORM_TYPES), RANKS, r6StatsReply };
