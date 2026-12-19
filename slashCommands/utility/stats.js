const { AttachmentBuilder, ChannelType, EmbedBuilder, InteractionContextType, SlashCommandBuilder } = require('discord.js');
const activity = require('../../activityStats');
const { barChart, shortDate } = require('../../statsChart');

const COLOR = 0x5865f2;
const RANGE_CHOICES = [
    { name: 'Last 7 days', value: 7 },
    { name: 'Last 14 days', value: 14 },
    { name: 'Last 30 days', value: 30 },
    { name: 'Last 90 days', value: 90 },
];

const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
const sum = (days, key) => days.reduce((total, day) => total + (day[key] ?? 0), 0);

function hours(seconds) {
    if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
    const h = seconds / 3600;
    return `${h >= 100 ? Math.round(h) : h.toFixed(1)}h`;
}

function totalsBy(days, field, pick = (value) => value) {
    const totals = {};
    for (const day of days) {
        for (const [id, value] of Object.entries(day[field] ?? {})) totals[id] = (totals[id] ?? 0) + pick(value);
    }
    return Object.entries(totals).filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
}

function ranking(entries, format, mention = (id) => `<@${id}>`, limit = 10) {
    if (!entries.length) return 'Nothing yet.';
    const medals = ['🥇', '🥈', '🥉'];
    return entries.slice(0, limit).map(([id, value], i) => `${medals[i] ?? `\`${i + 1}.\``} ${mention(id)} - ${format(value)}`).join('\n');
}

function sinceNote(stats, range) {
    if (!stats.since) return 'Stats start counting from now on, so check back in a bit.';
    const since = Date.parse(`${stats.since}T00:00:00Z`);
    const rangeStart = Date.now() - range * 24 * 60 * 60 * 1000;
    return since > rangeStart ? `Tracking started ${shortDate(stats.since)}, so older days are empty.` : `Times are in UTC.`;
}

async function chartFile(name, options) {
    return new AttachmentBuilder(await barChart(options), { name });
}

async function overview(interaction, stats, range) {
    const days = activity.lastDays(stats, range);
    const guild = interaction.guild;
    const busiest = [...days].sort((a, b) => b.messages - a.messages)[0];
    const topChatter = totalsBy(days, 'users', (u) => u.m)[0];
    const topVoice = totalsBy(days, 'users', (u) => u.v)[0];
    const topChannel = totalsBy(days, 'channels')[0];
    const inVoice = guild.voiceStates.cache.filter((s) => s.channelId && !s.member?.user.bot).size;
    const online = guild.presences.cache.filter((p) => p.status !== 'offline').size;

    const file = await chartFile('overview.png', {
        title: `${guild.name} - messages per day`,
        days: days.map((d) => d.key),
        series: [{ label: 'Messages', color: '#5865f2', values: days.map((d) => d.messages) }],
    });

    const embed = new EmbedBuilder()
        .setColor(COLOR)
        .setAuthor({ name: `${guild.name} stats - last ${range} days`, iconURL: guild.iconURL() ?? undefined })
        .addFields(
            { name: 'Members', value: `${guild.memberCount.toLocaleString('en-US')}${online ? `\n-# ${online.toLocaleString('en-US')} online` : ''}`, inline: true },
            { name: 'Joined / left', value: `+${sum(days, 'joins')} / -${sum(days, 'leaves')}`, inline: true },
            { name: 'In voice now', value: String(inVoice), inline: true },
            { name: 'Messages', value: sum(days, 'messages').toLocaleString('en-US'), inline: true },
            { name: 'Voice time', value: hours(sum(days, 'voice')), inline: true },
            { name: 'Reactions', value: sum(days, 'reactions').toLocaleString('en-US'), inline: true },
            { name: 'Top chatter', value: topChatter ? `<@${topChatter[0]}> (${plural(topChatter[1], 'message')})` : 'Nobody yet', inline: true },
            { name: 'Most in voice', value: topVoice ? `<@${topVoice[0]}> (${hours(topVoice[1])})` : 'Nobody yet', inline: true },
            { name: 'Busiest channel', value: topChannel ? `<#${topChannel[0]}>` : 'None yet', inline: true },
        )
        .setImage('attachment://overview.png')
        .setFooter({ text: `${busiest?.messages ? `Busiest day: ${shortDate(busiest.key)} (${plural(busiest.messages, 'message')}). ` : ''}${sinceNote(stats, range)}` });

    return { embeds: [embed], files: [file] };
}

async function messages(interaction, stats, range) {
    const days = activity.lastDays(stats, range);
    const file = await chartFile('messages.png', {
        title: 'Messages per day',
        days: days.map((d) => d.key),
        series: [{ label: 'Messages', color: '#5865f2', values: days.map((d) => d.messages) }],
    });
    const embed = new EmbedBuilder()
        .setColor(COLOR)
        .setTitle(`Messages - last ${range} days`)
        .setDescription(`**${sum(days, 'messages').toLocaleString('en-US')}** messages, about **${Math.round(sum(days, 'messages') / range).toLocaleString('en-US')}** a day.`)
        .addFields(
            { name: 'Top chatters', value: ranking(totalsBy(days, 'users', (u) => u.m), (n) => plural(n, 'message')), inline: true },
            { name: 'Top channels', value: ranking(totalsBy(days, 'channels'), (n) => plural(n, 'message'), (id) => `<#${id}>`), inline: true },
        )
        .setImage('attachment://messages.png')
        .setFooter({ text: sinceNote(stats, range) });
    return { embeds: [embed], files: [file] };
}

async function voice(interaction, stats, range) {
    const days = activity.lastDays(stats, range);
    const file = await chartFile('voice.png', {
        title: 'Hours in voice per day',
        days: days.map((d) => d.key),
        series: [{ label: 'Hours', color: '#57f287', values: days.map((d) => d.voice / 3600) }],
        formatValue: (n) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1)),
    });
    const now = interaction.guild.channels.cache
        .filter((c) => c.isVoiceBased() && c.members.some((m) => !m.user.bot))
        .map((c) => `${c} - ${c.members.filter((m) => !m.user.bot).size}`)
        .slice(0, 10);
    const embed = new EmbedBuilder()
        .setColor(0x57f287)
        .setTitle(`Voice - last ${range} days`)
        .setDescription(`**${hours(sum(days, 'voice'))}** spent in voice channels.`)
        .addFields(
            { name: 'Most time in voice', value: ranking(totalsBy(days, 'users', (u) => u.v), hours), inline: true },
            { name: 'Busiest voice channels', value: ranking(totalsBy(days, 'voiceChannels'), hours, (id) => `<#${id}>`), inline: true },
            { name: 'In voice right now', value: now.length ? now.join('\n') : 'Nobody' },
        )
        .setImage('attachment://voice.png')
        .setFooter({ text: `AFK channel time isn't counted. ${sinceNote(stats, range)}` });
    return { embeds: [embed], files: [file] };
}

async function reactions(interaction, stats, range) {
    const days = activity.lastDays(stats, range);
    const file = await chartFile('reactions.png', {
        title: 'Reactions per day',
        days: days.map((d) => d.key),
        series: [{ label: 'Reactions', color: '#fee75c', values: days.map((d) => d.reactions) }],
    });
    const embed = new EmbedBuilder()
        .setColor(0xfee75c)
        .setTitle(`Reactions - last ${range} days`)
        .setDescription(`**${sum(days, 'reactions').toLocaleString('en-US')}** reactions added.`)
        .addFields({ name: 'Top reactors', value: ranking(totalsBy(days, 'users', (u) => u.r), (n) => plural(n, 'reaction')) })
        .setImage('attachment://reactions.png')
        .setFooter({ text: sinceNote(stats, range) });
    return { embeds: [embed], files: [file] };
}

async function growth(interaction, stats, range) {
    const days = activity.lastDays(stats, range);
    const joins = sum(days, 'joins');
    const leaves = sum(days, 'leaves');
    const file = await chartFile('growth.png', {
        title: 'Joins and leaves per day',
        days: days.map((d) => d.key),
        series: [
            { label: 'Joined', color: '#57f287', values: days.map((d) => d.joins) },
            { label: 'Left', color: '#ed4245', values: days.map((d) => d.leaves) },
        ],
    });
    const counts = days.filter((d) => d.members !== null);
    const first = counts[0];
    const net = joins - leaves;
    const embed = new EmbedBuilder()
        .setColor(net >= 0 ? 0x57f287 : 0xed4245)
        .setTitle(`Growth - last ${range} days`)
        .addFields(
            { name: 'Members now', value: interaction.guild.memberCount.toLocaleString('en-US'), inline: true },
            { name: 'Joined', value: `+${joins.toLocaleString('en-US')}`, inline: true },
            { name: 'Left', value: `-${leaves.toLocaleString('en-US')}`, inline: true },
            { name: 'Net', value: `${net >= 0 ? '+' : ''}${net.toLocaleString('en-US')}`, inline: true },
            { name: 'Retention', value: joins ? `${Math.max(0, Math.round((1 - leaves / joins) * 100))}% stayed` : '-', inline: true },
            { name: 'Since', value: first ? `${first.members.toLocaleString('en-US')} on ${shortDate(first.key)}` : '-', inline: true },
        )
        .setImage('attachment://growth.png')
        .setFooter({ text: `Bots aren't counted. ${sinceNote(stats, range)}` });
    return { embeds: [embed], files: [file] };
}

async function roles(interaction) {
    const guild = interaction.guild;
    await guild.members.fetch().catch(() => null);
    const list = guild.roles.cache
        .filter((r) => r.id !== guild.id)
        .sort((a, b) => b.members.size - a.members.size || b.position - a.position);
    const noRoles = guild.members.cache.filter((m) => m.roles.cache.size <= 1 && !m.user.bot).size;
    const lines = list.first(20).map((r, i) => `\`${i + 1}.\` ${r} - ${plural(r.members.size, 'member')}`);
    const embed = new EmbedBuilder()
        .setColor(COLOR)
        .setTitle('Roles')
        .setDescription(lines.join('\n') || 'This server has no roles.')
        .addFields(
            { name: 'Total roles', value: String(list.size), inline: true },
            { name: 'Bot roles', value: String(list.filter((r) => r.managed).size), inline: true },
            { name: 'Members with no roles', value: String(noRoles), inline: true },
            { name: 'Empty roles', value: String(list.filter((r) => !r.members.size && !r.managed).size), inline: true },
            { name: 'Shown separately', value: String(list.filter((r) => r.hoist).size), inline: true },
            { name: 'With colors', value: String(list.filter((r) => r.color).size), inline: true },
        );
    return { embeds: [embed] };
}

async function channels(interaction, stats, range) {
    const guild = interaction.guild;
    const days = activity.lastDays(stats, range);
    const count = (types) => guild.channels.cache.filter((c) => types.includes(c.type)).size;
    const messageTotals = totalsBy(days, 'channels');
    const quiet = guild.channels.cache
        .filter((c) => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(c.type) && !messageTotals.some(([id]) => id === c.id))
        .size;
    const embed = new EmbedBuilder()
        .setColor(COLOR)
        .setTitle(`Channels - last ${range} days`)
        .addFields(
            { name: 'Text', value: String(count([ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum])), inline: true },
            { name: 'Voice', value: String(count([ChannelType.GuildVoice, ChannelType.GuildStageVoice])), inline: true },
            { name: 'Categories', value: String(count([ChannelType.GuildCategory])), inline: true },
            { name: 'Most messages', value: ranking(messageTotals, (n) => plural(n, 'message'), (id) => `<#${id}>`), inline: true },
            { name: 'Most voice time', value: ranking(totalsBy(days, 'voiceChannels'), hours, (id) => `<#${id}>`), inline: true },
        )
        .setFooter({ text: `${quiet} text channel${quiet === 1 ? ' had' : 's had'} no messages. ${sinceNote(stats, range)}` });
    return { embeds: [embed] };
}

async function member(interaction, stats, range) {
    const user = interaction.options.getUser('user') ?? interaction.user;
    const days = activity.lastDays(stats, range);
    const totals = days.reduce((acc, d) => {
        const u = d.users?.[user.id];
        if (u) { acc.m += u.m; acc.v += u.v; acc.r += u.r; }
        return acc;
    }, { m: 0, v: 0, r: 0 });
    const rank = (pick) => {
        const index = totalsBy(days, 'users', pick).findIndex(([id]) => id === user.id);
        return index === -1 ? 'unranked' : `#${index + 1}`;
    };
    const file = await chartFile('member.png', {
        title: `${user.username} - messages per day`,
        days: days.map((d) => d.key),
        series: [{ label: 'Messages', color: '#eb459e', values: days.map((d) => d.users?.[user.id]?.m ?? 0) }],
    });
    const embed = new EmbedBuilder()
        .setColor(0xeb459e)
        .setAuthor({ name: `${user.username} - last ${range} days`, iconURL: user.displayAvatarURL() })
        .addFields(
            { name: 'Messages', value: `${totals.m.toLocaleString('en-US')}\n-# ${rank((u) => u.m)}`, inline: true },
            { name: 'Voice time', value: `${hours(totals.v)}\n-# ${rank((u) => u.v)}`, inline: true },
            { name: 'Reactions', value: `${totals.r.toLocaleString('en-US')}\n-# ${rank((u) => u.r)}`, inline: true },
        )
        .setImage('attachment://member.png')
        .setFooter({ text: sinceNote(stats, range) });
    return { embeds: [embed], files: [file] };
}

const HANDLERS = { overview, messages, voice, reactions, growth, roles, channels, member };

const withRange = (sub) => sub.addIntegerOption((opt) => opt.setName('days').setDescription('How far back to look (default: 7 days)').addChoices(...RANGE_CHOICES));

module.exports = {
    cooldown: 5,
    data: new SlashCommandBuilder()
        .setName('stats')
        .setDescription('Server activity stats')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addSubcommand((sub) => withRange(sub.setName('overview').setDescription('Members, messages, voice and reactions at a glance')))
        .addSubcommand((sub) => withRange(sub.setName('messages').setDescription('Messages per day, top chatters and top channels')))
        .addSubcommand((sub) => withRange(sub.setName('voice').setDescription('Time in voice per day and who talks the most')))
        .addSubcommand((sub) => withRange(sub.setName('reactions').setDescription('Reactions per day and top reactors')))
        .addSubcommand((sub) => withRange(sub.setName('growth').setDescription('Joins, leaves and member count over time')))
        .addSubcommand((sub) => sub.setName('roles').setDescription('Roles by member count'))
        .addSubcommand((sub) => withRange(sub.setName('channels').setDescription('The busiest text and voice channels')))
        .addSubcommand((sub) => withRange(sub.setName('member').setDescription('One member\'s messages, voice time and reactions')
            .addUserOption((opt) => opt.setName('user').setDescription('Who to look at (default: you)')))),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const range = interaction.options.getInteger('days') ?? 7;
        await interaction.deferReply({ loadingText: 'Counting things up...' });
        const stats = sub === 'roles' ? null : await activity.getStats(interaction.guild.id, interaction.client);
        return interaction.editReply(await HANDLERS[sub](interaction, stats, range));
    },
};
