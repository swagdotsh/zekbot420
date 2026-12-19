const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const TIMEOUT_MS = 10000;
const USER = /^[\w-]{3,20}$/;
const SUB = /^\w{2,21}$/;
const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const USER_AGENT = 'discord:zekbot420:1.0 (by /u/zekbot420)';

let token = null;

class RedditError extends Error {}

async function appToken() {
    const { REDDIT_CLIENT_ID: id, REDDIT_CLIENT_SECRET: secret } = process.env;
    if (!id || !secret) throw new RedditError('Reddit lookups need `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET` in the bot\'s settings.');
    if (token && token.expires > Date.now() + 60000) return token.value;
    const response = await fetch('https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`, 'User-Agent': USER_AGENT },
        body: new URLSearchParams({ grant_type: 'client_credentials' }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Reddit token ${response.status}`);
    const data = await response.json();
    token = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 };
    return token.value;
}

async function api(pathname) {
    const response = await fetch(`https://oauth.reddit.com${pathname}`, {
        headers: { Authorization: `Bearer ${await appToken()}`, 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'manual',
    });
    if (response.status === 404 || response.status === 403 || response.status === 302) return null;
    if (!response.ok) throw new Error(`Reddit ${response.status}`);
    return response.json();
}

const clean = (url) => (url ? url.split('?')[0].replace(/&amp;/g, '&') : null);
const imageOf = (url) => (url ? url.replace(/&amp;/g, '&') : null);
const clip = (text, max) => (text && text.length > max ? `${text.slice(0, max - 1)}…` : text);
const ts = (seconds) => `<t:${Math.floor(seconds)}:D>`;

async function user(input) {
    const text = String(input ?? '').trim();
    const name = (text.match(/reddit\.com\/u(?:ser)?\/([\w-]+)/i)?.[1] ?? text.replace(/^\/?u\//i, '')).trim();
    if (!USER.test(name)) return { error: 'Give a Reddit username like `spez` or `u/spez`.' };

    const about = await api(`/user/${name}/about`);
    const data = about?.data;
    if (!data || data.is_suspended) return { error: data?.is_suspended ? `u/${name} is suspended.` : `There's no Reddit user called **u/${name}**.` };

    const url = `https://www.reddit.com/user/${data.name}`;
    const embed = new EmbedBuilder()
        .setColor(0xff4500)
        .setAuthor({ name: 'Reddit', iconURL: 'https://www.redditstatic.com/desktop2x/img/favicon/favicon-32x32.png' })
        .setTitle(`u/${data.name}`)
        .setURL(url)
        .setThumbnail(clean(data.snoovatar_img) || clean(data.icon_img))
        .setDescription(clip(data.subreddit?.public_description?.trim(), 500) || '*No bio*')
        .addFields(
            { name: 'Karma', value: COMPACT.format(data.total_karma ?? data.link_karma + data.comment_karma), inline: true },
            { name: 'Post karma', value: COMPACT.format(data.link_karma ?? 0), inline: true },
            { name: 'Comment karma', value: COMPACT.format(data.comment_karma ?? 0), inline: true },
            { name: 'Cake day', value: ts(data.created_utc), inline: true },
        );
    const badges = [data.is_gold && '⭐ Premium', data.is_mod && '🛡️ Moderator', data.is_employee && '🏢 Reddit employee', data.verified && '✅ Verified email'].filter(Boolean);
    if (badges.length) embed.addFields({ name: 'Badges', value: badges.join('\n'), inline: true });
    if (data.subreddit?.over_18) embed.setFooter({ text: 'NSFW profile' });
    if (data.subreddit?.banner_img) embed.setImage(imageOf(data.subreddit.banner_img));

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Profile').setURL(url),
    );
    return { embeds: [embed], components: [buttons] };
}

async function subreddit(input, { nsfwAllowed = false } = {}) {
    const text = String(input ?? '').trim();
    const name = (text.match(/reddit\.com\/r\/(\w+)/i)?.[1] ?? text.replace(/^\/?r\//i, '')).trim();
    if (!SUB.test(name)) return { error: 'Give a subreddit like `discordapp` or `r/discordapp`.' };

    const about = await api(`/r/${name}/about`);
    const data = about?.data;
    if (!data?.display_name) return { error: `There's no public subreddit called **r/${name}**.` };
    if (data.over18 && !nsfwAllowed) return { error: `r/${data.display_name} is NSFW, so I'll only show it in age-restricted channels.` };

    const hot = await api(`/r/${data.display_name}/hot?limit=6`).catch(() => null);
    const posts = (hot?.data?.children ?? []).map((c) => c.data).filter((p) => !p.stickied && (!p.over_18 || nsfwAllowed)).slice(0, 4);

    const url = `https://www.reddit.com/r/${data.display_name}`;
    const embed = new EmbedBuilder()
        .setColor(data.primary_color ? parseInt(data.primary_color.replace('#', ''), 16) || 0xff4500 : 0xff4500)
        .setAuthor({ name: 'Reddit', iconURL: 'https://www.redditstatic.com/desktop2x/img/favicon/favicon-32x32.png' })
        .setTitle(data.display_name_prefixed)
        .setURL(url)
        .setThumbnail(clean(data.community_icon) || clean(data.icon_img) || null)
        .setDescription(clip(data.public_description?.trim() || data.title, 500) || '*No description*')
        .addFields(
            { name: 'Members', value: COMPACT.format(data.subscribers ?? 0), inline: true },
            { name: 'Online', value: data.active_user_count != null ? COMPACT.format(data.active_user_count) : '-', inline: true },
            { name: 'Created', value: ts(data.created_utc), inline: true },
        );
    if (posts.length) {
        embed.addFields({
            name: 'Hot right now',
            value: posts.map((p) => `[${clip(p.title, 90).replace(/[[\]]/g, '')}](https://www.reddit.com${p.permalink}) · ⬆️ ${COMPACT.format(p.score)} · 💬 ${COMPACT.format(p.num_comments)}`).join('\n').slice(0, 1024),
        });
    }
    if (data.banner_background_image || data.banner_img) embed.setImage(clean(data.banner_background_image) || clean(data.banner_img));
    if (data.over18) embed.setFooter({ text: 'NSFW subreddit' });

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Open').setURL(url),
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Top this week').setURL(`${url}/top/?t=week`),
    );
    return { embeds: [embed], components: [buttons] };
}

module.exports = { user, subreddit, RedditError };
