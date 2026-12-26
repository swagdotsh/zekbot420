const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const TIMEOUT_MS = 10000;
const STATE_DOT = { online: '🟢 Online', 'in-game': '🎮 In game', offline: '⚫ Offline' };

const tag = (xml, name) => {
    const match = xml.match(new RegExp(`<${name}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([\\s\\S]*?))</${name}>`));
    return match ? (match[1] ?? match[2] ?? '').trim() : null;
};
const clip = (text, max) => (text && text.length > max ? `${text.slice(0, max - 1)}…` : text);
const stripHtml = (html) => String(html ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, '\'').trim();

function profilePath(input) {
    const text = String(input ?? '').trim();
    const link = text.match(/steamcommunity\.com\/(id|profiles)\/([^/?#\s]+)/i);
    if (link) return `${link[1].toLowerCase()}/${encodeURIComponent(link[2])}`;
    if (/^7656119\d{10}$/.test(text)) return `profiles/${text}`;
    if (/^[\w-]{2,32}$/.test(text)) return `id/${encodeURIComponent(text)}`;
    return null;
}

async function profile(input) {
    const pathPart = profilePath(input);
    if (!pathPart) return { error: 'Give a Steam custom URL name, a SteamID64 or a profile link.' };

    const response = await fetch(`https://steamcommunity.com/${pathPart}/?xml=1`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Steam ${response.status}`);
    const xml = await response.text();
    if (/<error>/i.test(xml) || !tag(xml, 'steamID64')) return { error: `I couldn't find a Steam profile for **${clip(String(input), 60)}**.` };

    const id64 = tag(xml, 'steamID64');
    const url = `https://steamcommunity.com/profiles/${id64}`;
    const isPublic = tag(xml, 'privacyState') === 'public';
    const state = tag(xml, 'onlineState');
    const game = tag(xml, 'inGameInfo') ? tag(tag(xml, 'inGameInfo'), 'gameName') : null;
    const summary = stripHtml(tag(xml, 'summary'));

    const embed = new EmbedBuilder()
        .setColor(0x1b2838)
        .setAuthor({ name: 'Steam', iconURL: 'https://store.steampowered.com/favicon.ico' })
        .setTitle(tag(xml, 'steamID') || id64)
        .setURL(url)
        .setThumbnail(tag(xml, 'avatarFull'))
        .setDescription(isPublic ? clip(summary, 500) || '*No summary*' : '🔒 This profile is private.');

    const fields = [
        { name: 'Status', value: game ? `🎮 Playing ${game}` : STATE_DOT[state] ?? (stripHtml(tag(xml, 'stateMessage')) || 'Unknown'), inline: true },
        { name: 'SteamID64', value: `\`${id64}\``, inline: true },
    ];
    const customUrl = tag(xml, 'customURL');
    if (customUrl) fields.push({ name: 'Custom URL', value: `/id/${customUrl}`, inline: true });
    const since = tag(xml, 'memberSince');
    if (since) fields.push({ name: 'Member since', value: since, inline: true });
    const realName = tag(xml, 'realname');
    if (realName) fields.push({ name: 'Real name', value: clip(realName, 100), inline: true });
    const location = tag(xml, 'location');
    if (location) fields.push({ name: 'Location', value: clip(location, 100), inline: true });

    const bans = [tag(xml, 'vacBanned') === '1' && '⚠️ VAC banned', tag(xml, 'tradeBanState') && tag(xml, 'tradeBanState') !== 'None' && `⚠️ Trade ban: ${tag(xml, 'tradeBanState')}`, tag(xml, 'isLimitedAccount') === '1' && 'Limited account'].filter(Boolean);
    if (bans.length) fields.push({ name: 'Account', value: bans.join('\n'), inline: true });

    const games = [...(tag(xml, 'mostPlayedGames') ?? '').matchAll(/<mostPlayedGame>([\s\S]*?)<\/mostPlayedGame>/g)].slice(0, 3).map(([, block]) => {
        const hours = tag(block, 'hoursOnRecord');
        return `**${tag(block, 'gameName')}**${hours ? ` - ${hours} h total` : ''}`;
    });
    if (games.length) fields.push({ name: 'Most played lately', value: games.join('\n') });
    embed.addFields(fields);

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Profile').setURL(url),
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Games').setURL(`${url}/games/?tab=all`),
    );
    return { embeds: [embed], components: [buttons] };
}

module.exports = { profile };
