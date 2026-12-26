const { EmbedBuilder, ChannelType } = require('discord.js');

const STATUS_PAGE = 'https://zekbot420.statuspage.io';
const STATUS_API = `${STATUS_PAGE}/api/v2/summary.json`;
const INDICATOR_COLORS = { none: '#2ecc71', minor: '#f1c40f', major: '#e67e22', critical: '#e74c3c' };
const IMPACT_LABELS = { none: 'None', minor: 'Minor', major: 'Major', critical: 'Critical' };

async function statusReply(footer = { text: STATUS_PAGE }) {
    let summary;
    try {
        summary = await (await fetch(STATUS_API, { signal: AbortSignal.timeout(10000) })).json();
    } catch {
        return `⚠️ **I could not reach the zekbot420 status page**. Try checking manually: ${STATUS_PAGE}`;
    }

    const { status, incidents, scheduled_maintenances: maintenances } = summary;
    const active = incidents.filter((i) => i.status !== 'resolved');
    const upcoming = maintenances.filter((m) => m.status !== 'completed');

    const embed = new EmbedBuilder()
        .setTitle('zekbot420 Status')
        .setURL(STATUS_PAGE)
        .setColor(INDICATOR_COLORS[status.indicator] ?? '#95a5a6')
        .setFooter(footer)
        .setTimestamp();

    if (!active.length && !upcoming.length) {
        embed
            .setDescription("No known reported issues or scheduled maintenances with zekbot420 were found.\nIf you're running into issues, [join the support server to report it](https://discord.gg/g3QnnbENCM).")
            .addFields({ name: 'Overall Status', value: status.description });
        return { embeds: [embed] };
    }

    embed.setDescription(status.description);
    if (active.length) {
        const list = active.map((i) => {
            const latest = i.incident_updates?.[0]?.body ?? 'No details available.';
            return `**[${i.name}](${i.shortlink})**\nImpact: **${IMPACT_LABELS[i.impact] ?? i.impact}**\n${latest}`;
        }).join('\n\n');
        embed.addFields({ name: 'Active Incidents', value: list.slice(0, 1024) });
    }
    if (upcoming.length) {
        const list = upcoming.map((m) => `**[${m.name}](${m.shortlink})**\nScheduled: ${new Date(m.scheduled_for).toUTCString()}`).join('\n\n');
        embed.addFields({ name: 'Scheduled Maintenance', value: list.slice(0, 1024) });
    }
    return { embeds: [embed] };
}

async function serverInfoEmbed(guild) {
    const owner = await guild.fetchOwner();
    await guild.members.fetch();

    const countChannels = (type) => guild.channels.cache.filter((c) => c.type === type).size;
    const bots = guild.members.cache.filter((m) => m.user.bot).size;
    const created = Math.floor(guild.createdTimestamp / 1000);
    const banner = guild.bannerURL({ forceStatic: false, size: 1024 });
    const field = (name, value, inline = true) => ({ name, value: String(value), inline });

    return new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(guild.name)
        .setThumbnail(guild.iconURL({ forceStatic: false, size: 1024 }))
        .addFields(
            field('Owner', `<@${owner.id}>`),
            field('Members', guild.memberCount),
            field('Humans', guild.members.cache.size - bots),
            field('Bots', bots),
            field('Roles', guild.roles.cache.size),
            field('Channels', guild.channels.cache.size),
            field('Voice Channels', countChannels(ChannelType.GuildVoice)),
            field('Categories', countChannels(ChannelType.GuildCategory)),
            field('Boosts', guild.premiumSubscriptionCount || 0),
            field('Boost Level', `Tier ${guild.premiumTier}`),
            field('Created', `<t:${created}:F> (<t:${created}:R>)`, false),
            field('Banner', banner ? `[Click here](${banner})` : 'None', false)
        )
        .setFooter({ text: `Server ID: ${guild.id}` })
        .setTimestamp();
}

module.exports = { statusReply, serverInfoEmbed };
