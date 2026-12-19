const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const activity = require('../activityStats');

const ts = (ms, style = 'R') => `<t:${Math.floor(ms / 1000)}:${style}>`;

async function seenReply(guild, user) {
    if (user.bot) return { error: 'I don\'t keep track of bots.' };
    const member = await guild.members.fetch(user.id).catch(() => null);
    const seen = await activity.getSeen(guild.id, user.id, guild.client);
    const voice = member?.voice?.channelId && activity.currentVoiceSession(guild.id, user.id);
    const lines = [];

    if (voice) lines.push(`🔊 In ${member.voice.channel} right now, since ${ts(voice.since)}`);
    if (seen?.m) lines.push(`💬 Last message ${ts(seen.m)} in <#${seen.mc}> (${ts(seen.m, 'f')})`);
    if (seen?.v && !voice) lines.push(`🔊 Last in voice ${ts(seen.v)} in <#${seen.vc}> (${ts(seen.v, 'f')})`);

    if (!lines.length) {
        return { content: `I haven't seen **${user.username}** do anything here yet.${member ? '' : ' They aren\'t in this server.'}\n-# I only know about messages and voice from after I started keeping track.` };
    }

    const last = Math.max(seen?.m ?? 0, voice ? Date.now() : seen?.v ?? 0);
    return {
        embeds: [new EmbedBuilder()
            .setColor(0x5865f2)
            .setAuthor({ name: `${member?.displayName ?? user.username} was last active ${voice ? 'just now' : 'here'}`, iconURL: user.displayAvatarURL() })
            .setDescription(lines.join('\n'))
            .setFooter({ text: member ? `Last active ${new Date(last).toUTCString()}` : 'They aren\'t in this server anymore.' })],
    };
}

async function accountAgeReply(guild, which, count = 10) {
    const members = await guild.members.fetch();
    const humans = [...members.values()].filter((m) => !m.user.bot);
    if (!humans.length) return { error: 'There\'s nobody here to compare.' };
    humans.sort((a, b) => (which === 'oldest' ? a.user.createdTimestamp - b.user.createdTimestamp : b.user.createdTimestamp - a.user.createdTimestamp));
    const top = humans.slice(0, count);
    const [first] = top;
    const lines = top.map((m, i) => `\`${i + 1}.\` ${m} - created ${ts(m.user.createdTimestamp, 'D')} (${ts(m.user.createdTimestamp)})`);

    return {
        embeds: [new EmbedBuilder()
            .setColor(which === 'oldest' ? 0xfee75c : 0x57f287)
            .setAuthor({ name: `${which === 'oldest' ? 'Oldest' : 'Newest'} Discord accounts in ${guild.name}`, iconURL: guild.iconURL() ?? undefined })
            .setThumbnail(first.user.displayAvatarURL({ size: 256 }))
            .setDescription(lines.join('\n'))
            .setFooter({ text: `Out of ${humans.length.toLocaleString('en-US')} members. Bots aren't counted.` })],
        allowedMentions: { parse: [] },
    };
}

function splitChoices(text) {
    const raw = String(text ?? '').trim();
    const separator = [/\s*\|\s*/, /\s*,\s*/, /\s+or\s+/i].find((re) => re.test(raw));
    const parts = separator ? raw.split(separator) : raw.split(/\s+/);
    return [...new Set(parts.map((p) => p.trim()).filter(Boolean))];
}

function chooseReply(options) {
    const choices = options.map((o) => String(o).trim()).filter(Boolean);
    if (choices.length < 2) return { error: 'Give me at least two things to pick from.' };
    const pick = choices[Math.floor(Math.random() * choices.length)];
    return {
        content: `🎲 I pick **${pick.slice(0, 1500)}**`,
        allowedMentions: { parse: [] },
    };
}

const KEY_PERMISSIONS = [
    ['Administrator', PermissionFlagsBits.Administrator],
    ['Manage Server', PermissionFlagsBits.ManageGuild],
    ['Manage Roles', PermissionFlagsBits.ManageRoles],
    ['Manage Channels', PermissionFlagsBits.ManageChannels],
    ['Ban Members', PermissionFlagsBits.BanMembers],
    ['Kick Members', PermissionFlagsBits.KickMembers],
    ['Timeout Members', PermissionFlagsBits.ModerateMembers],
    ['Manage Messages', PermissionFlagsBits.ManageMessages],
];

async function userInfoReply(user, guild) {
    const full = await user.fetch(true).catch(() => user);
    const member = guild ? await guild.members.fetch(user.id).catch(() => null) : null;
    const embed = new EmbedBuilder()
        .setColor(member?.displayColor || full.accentColor || 0x5865f2)
        .setAuthor({ name: full.tag ?? full.username, iconURL: full.displayAvatarURL() })
        .setThumbnail(member?.displayAvatarURL({ size: 512 }) ?? full.displayAvatarURL({ size: 512 }))
        .addFields(
            { name: 'Display name', value: member?.displayName ?? full.globalName ?? full.username, inline: true },
            { name: 'ID', value: `\`${full.id}\``, inline: true },
            { name: 'Bot', value: full.bot ? 'Yes' : 'No', inline: true },
            { name: 'Account created', value: `${ts(full.createdTimestamp, 'D')}\n${ts(full.createdTimestamp)}`, inline: true },
        );

    if (full.primaryGuild?.identityEnabled && full.primaryGuild.tag) {
        embed.addFields({ name: 'Server tag', value: full.primaryGuild.tag, inline: true });
    }

    if (member) {
        embed.addFields({ name: 'Joined server', value: `${ts(member.joinedTimestamp, 'D')}\n${ts(member.joinedTimestamp)}`, inline: true });
        if (member.premiumSinceTimestamp) embed.addFields({ name: 'Boosting since', value: ts(member.premiumSinceTimestamp, 'D'), inline: true });
        if (member.communicationDisabledUntilTimestamp > Date.now()) embed.addFields({ name: 'Timed out until', value: ts(member.communicationDisabledUntilTimestamp, 'f'), inline: true });

        const roles = member.roles.cache.filter((r) => r.id !== guild.id).sort((a, b) => b.position - a.position);
        const shown = roles.first(15).map(String).join(' ');
        embed.addFields({ name: `Roles (${roles.size})`, value: roles.size ? `${shown}${roles.size > 15 ? ` and ${roles.size - 15} more` : ''}` : 'None' });

        const perms = member.id === guild.ownerId
            ? ['Server owner']
            : KEY_PERMISSIONS.filter(([, bit]) => member.permissions.has(bit)).map(([name]) => name);
        if (perms.length) embed.addFields({ name: 'Key permissions', value: perms.includes('Administrator') ? 'Administrator' : perms.join(', ') });

        const seen = await activity.getSeen(guild.id, user.id, guild.client).catch(() => null);
        const lastActive = Math.max(seen?.m ?? 0, seen?.v ?? 0);
        if (lastActive) embed.addFields({ name: 'Last active', value: ts(lastActive), inline: true });
    }

    const banner = full.bannerURL({ size: 1024 });
    if (banner) embed.setImage(banner);
    embed.setFooter({ text: member ? `Member #${await joinPosition(guild, member)}` : 'Not in this server' });
    return { embeds: [embed], allowedMentions: { parse: [] } };
}

async function joinPosition(guild, member) {
    const members = guild.members.cache.size >= guild.memberCount * 0.9 ? guild.members.cache : await guild.members.fetch().catch(() => guild.members.cache);
    return [...members.values()].filter((m) => m.joinedTimestamp && m.joinedTimestamp < member.joinedTimestamp).length + 1;
}

module.exports = { seenReply, accountAgeReply, splitChoices, chooseReply, userInfoReply };
