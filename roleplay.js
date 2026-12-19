const path = require('path');
const { EmbedBuilder } = require('discord.js');
const { updateJson } = require('./jsonStore');
const { DATA_DIR } = require('./paths');

const API = 'https://nekos.best/api/v2';
const COUNTS_FILE = path.join(DATA_DIR, 'roleplay.json');
const COLOR = 0xf4a3c1;

const ACTIONS = {
    hug: { verb: 'hugs', noun: 'hug' },
    kiss: { verb: 'kisses', noun: 'kiss' },
    pat: { verb: 'pats', noun: 'pat' },
    cuddle: { verb: 'cuddles', noun: 'cuddle' },
    peck: { verb: 'gives a little kiss to', noun: 'peck' },
    blowkiss: { verb: 'blows a kiss to', noun: 'blown kiss' },
    handhold: { verb: 'holds hands with', noun: 'hand hold' },
    highfive: { verb: 'high fives', noun: 'high five' },
    handshake: { verb: 'shakes hands with', noun: 'handshake' },
    carry: { verb: 'carries', noun: 'carry' },
    lappillow: { verb: 'lets {target} rest on their lap,', noun: 'lap pillow', custom: true },
    kabedon: { verb: 'pins {target} against the wall', noun: 'kabedon', custom: true },
    feed: { verb: 'feeds', noun: 'feeding' },
    tickle: { verb: 'tickles', noun: 'tickle' },
    poke: { verb: 'pokes', noun: 'poke' },
    wave: { verb: 'waves at', noun: 'wave' },
    stare: { verb: 'stares at', noun: 'stare' },
    bite: { verb: 'bites', noun: 'bite' },
    bonk: { verb: 'bonks', noun: 'bonk' },
    slap: { verb: 'slaps', noun: 'slap' },
    punch: { verb: 'punches', noun: 'punch' },
    kick: { verb: 'kicks', noun: 'kick' },
    yeet: { verb: 'yeets', noun: 'yeet' },
    shoot: { verb: 'shoots', noun: 'shot' },
    baka: { verb: 'calls {target} a baka', noun: 'baka', custom: true },
};

const EMOTES = {
    blush: 'is blushing',
    cry: 'is crying',
    dance: 'is dancing',
    happy: 'is happy',
    laugh: 'is laughing',
    smile: 'smiles',
    smug: 'looks smug',
    pout: 'is pouting',
    angry: 'is angry',
    bored: 'is bored',
    sleep: 'is sleeping',
    yawn: 'yawns',
    think: 'is thinking',
    shrug: 'shrugs',
    facepalm: 'facepalms',
    wink: 'winks',
    nod: 'nods',
    nope: 'says nope',
    run: 'runs away',
    clap: 'claps',
    thumbsup: 'gives a thumbs up',
    salute: 'salutes',
    tableflip: 'flips a table',
    teehee: 'giggles',
    shocked: 'is shocked',
};

async function gif(category) {
    const response = await fetch(`${API}/${category}`, { signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'zekbot420-discord-bot' } });
    if (!response.ok) throw new Error(`nekos.best ${response.status}`);
    const data = await response.json();
    return data.results?.[0] ?? null;
}

async function bumpCount(giverId, receiverId, action) {
    const key = `${giverId}:${receiverId}:${action}`;
    let count = 0;
    await updateJson(COUNTS_FILE, {}, (all) => {
        all[key] = (all[key] ?? 0) + 1;
        count = all[key];
        return all;
    });
    return count;
}

const nameOf = (member, user) => member?.displayName ?? user.globalName ?? user.username;
const ordinal = (n) => {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
};

async function actionReply(action, { user, member, target, targetMember, botId }) {
    const info = ACTIONS[action];
    if (!info) return { error: 'I don\'t know that one.' };
    if (!target) return { error: `Who do you want to ${action}?` };

    const self = target.id === user.id;
    const giver = nameOf(member, user);
    const receiver = self ? 'themselves' : nameOf(targetMember, target);
    const sentence = info.custom
        ? `**${giver}** ${info.verb.replace('{target}', `**${receiver}**`)}`
        : `**${giver}** ${info.verb} **${receiver}**`;

    const [result, count] = await Promise.all([
        gif(action).catch(() => null),
        self ? Promise.resolve(null) : bumpCount(user.id, target.id, action).catch(() => null),
    ]);

    const embed = new EmbedBuilder().setColor(COLOR).setDescription(`${sentence}${target.id === botId ? ' 💕' : ''}`);
    if (result?.url) embed.setImage(result.url);
    const footer = [
        count ? `That's ${receiver}'s ${ordinal(count)} ${info.noun} from ${giver}` : null,
        result?.anime_name ? `From ${result.anime_name}` : null,
    ].filter(Boolean).join(' · ');
    if (footer) embed.setFooter({ text: footer.slice(0, 2048) });

    return {
        content: self ? undefined : `<@${target.id}>`,
        embeds: [embed],
        allowedMentions: { users: self ? [] : [target.id] },
    };
}

async function emoteReply(emote, { user, member }) {
    const text = EMOTES[emote];
    if (!text) return { error: 'I don\'t know that one.' };
    const result = await gif(emote).catch(() => null);
    const embed = new EmbedBuilder().setColor(COLOR).setDescription(`**${nameOf(member, user)}** ${text}`);
    if (result?.url) embed.setImage(result.url);
    if (result?.anime_name) embed.setFooter({ text: `From ${result.anime_name}` });
    return { embeds: [embed] };
}

module.exports = { ACTIONS, EMOTES, actionReply, emoteReply };
