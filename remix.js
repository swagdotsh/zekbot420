const fs = require('fs');
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');
const { readJson, writeJsonAtomic, withFileLock } = require('./jsonStore');
const { guildFile } = require('./paths');
const { getPrefix } = require('./prefix');
const { CALL_NAMES } = require('./socialEmbeds');

const MAX_MESSAGES = 5000;
const MIN_MESSAGES = 50;
const MAX_TEXT = 500;
const MAX_WORDS = 35;
const MAX_CHANNELS = 25;
const MAX_TALK_CHANNELS = 10;
const EVERY_MINUTES = { min: 5, max: 7 * 24 * 60 };
const MAX_RECENT = 100;
const REPLY_GAP_MS = 3000;
const DIALOGUE_CHANCE = 0.25;
const TICK_MS = 60 * 1000;
const STUDY = { default: 1000, max: MAX_MESSAGES, maxScanned: 10000 };
const FLUSH_MS = 60 * 1000;
const IDLE_MS = 30 * 60 * 1000;
const TRIES = 40;
const CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildForum];
const TALK_CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice];
const SPEAKERS = ['🐸 Frog', '🦊 Fox', '🐻 Bear', '🦝 Raccoon', '🐧 Penguin', '🦆 Duck', '🐱 Cat', '🐶 Dog', '🦉 Owl', '🐢 Turtle'];
const PRIVATE_INFO = /[\w.+-]+@[\w-]+\.\w{2,}|(?:\d[\s().-]?){7,}/;
const CUSTOM_EMOJI = /^<a?:\w+:\d+>$/;

const store = createGuildStore('remix.json', () => ({
    enabled: false,
    channels: [],
    talkChannels: [],
    replyChance: 10,
    replyToReplies: true,
    everyMinutes: 0,
    dialogues: true,
    optedOut: [],
    recent: [],
}));

const corpora = new Map();
const lastReplyAt = new Map();
const lastTimedAt = new Map();
const studying = new Map();

const corpusFile = (guildId) => guildFile(guildId, 'remixMessages.json');

async function loadCorpus(guildId) {
    if (!corpora.has(guildId)) {
        const loading = readJson(corpusFile(guildId), []).then((messages) => ({
            messages: Array.isArray(messages) ? messages : [],
            dirty: false,
            chain: null,
            usedAt: Date.now(),
        }));
        corpora.set(guildId, loading);
        loading.then((corpus) => { if (corpora.get(guildId) === loading) corpora.set(guildId, corpus); })
            .catch(() => corpora.delete(guildId));
    }
    const corpus = await corpora.get(guildId);
    corpus.usedAt = Date.now();
    return corpus;
}

function changed(corpus) {
    corpus.dirty = true;
    corpus.chain = null;
}

async function removeWhere(guildId, matches) {
    const corpus = await loadCorpus(guildId);
    const before = corpus.messages.length;
    corpus.messages = corpus.messages.filter((entry) => !matches(entry));
    if (corpus.messages.length !== before) changed(corpus);
    return before - corpus.messages.length;
}

async function clearCorpus(guildId) {
    studying.delete(guildId);
    const corpus = await loadCorpus(guildId).catch(() => null);
    if (corpus) Object.assign(corpus, { messages: [], dirty: false, chain: null });
    const file = corpusFile(guildId);
    await withFileLock(file, () => fs.promises.rm(file, { force: true }));
}

async function flushCorpus(guildId, corpus) {
    if (!corpus.dirty) return;
    corpus.dirty = false;
    try {
        await writeJsonAtomic(corpusFile(guildId), corpus.messages);
    } catch (error) {
        corpus.dirty = true;
        console.error(`[remix] couldn't save messages for ${guildId}:`, error.message);
    }
}

async function flushRemix() {
    for (const [guildId, corpus] of [...corpora]) {
        if (corpus instanceof Promise) continue;
        await flushCorpus(guildId, corpus);
        if (!corpus.dirty && Date.now() - corpus.usedAt > IDLE_MS && corpora.get(guildId) === corpus) corpora.delete(guildId);
    }
}

function cleanText(content) {
    const text = String(content ?? '');
    if (!text || /```|\|\|/.test(text) || PRIVATE_INFO.test(text.replace(/<[^>\s]+>|https?:\/\/\S+/g, ''))) return null;
    const words = text
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/<?https?:\/\/\S+/gi, ' ')
        .replace(/\b(?:discord\.gg|discord(?:app)?\.com\/invite)\/\S+/gi, ' ')
        .replace(/<(?:@[!&]?|#)\d+>|<\/[^>]+>|<t:[^>]+>/g, ' ')
        .replace(/@(?:everyone|here)/gi, ' ')
        .replace(/^\s*(?:-#|#{1,3}|>{1,3}|[-*])\s+/gm, '')
        .split(/\s+/)
        .map((word) => (CUSTOM_EMOJI.test(word) ? word : word.replace(/[*~`|\\]|__/g, '')))
        .filter((word) => word && (word.length <= 40 || CUSTOM_EMOJI.test(word)));
    const cleaned = words.join(' ');
    return words.length >= 2 && cleaned.length <= MAX_TEXT ? cleaned : null;
}

const baseChannel = (channel) => (channel?.isThread?.() ? channel.parent : channel);

function canLearnFrom(channel, config) {
    if (!channel || channel.type === ChannelType.PrivateThread) return false;
    const base = baseChannel(channel);
    if (!base) return false;
    if (config.channels.length) return config.channels.includes(base.id);
    if (config.talkChannels.includes(base.id)) return true;
    return !base.nsfw && Boolean(base.permissionsFor(base.guild.roles.everyone)?.has(PermissionFlagsBits.ViewChannel));
}

const key = (word) => word.toLowerCase();
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const push = (map, name, value) => (map.get(name)?.push(value) ?? map.set(name, [value]));

function buildChain(texts) {
    const chain = { starts: [], singles: new Map(), pairs: new Map(), source: `\n${texts.map(key).join('\n')}\n` };
    for (const text of texts) {
        const words = text.split(' ');
        chain.starts.push(words[0]);
        for (let i = 0; i < words.length; i++) {
            const next = words[i + 1] ?? null;
            push(chain.singles, key(words[i]), next);
            if (i > 0) push(chain.pairs, `${key(words[i - 1])} ${key(words[i])}`, next);
        }
    }
    return chain;
}

function walk(chain, first) {
    const words = [...first];
    while (words.length < MAX_WORDS) {
        const last = key(words[words.length - 1]);
        const singles = chain.singles.get(last);
        const pairs = words.length > 1 ? chain.pairs.get(`${key(words[words.length - 2])} ${last}`) : null;
        const predictable = pairs && new Set(pairs.map((w) => w && key(w))).size === 1;
        const options = pairs && !(predictable && Math.random() < 0.4) ? pairs : singles;
        const next = options ? pick(options) : null;
        if (next === null) break;
        words.push(next);
    }
    return words;
}

function generate(chain, start = null) {
    const first = start?.trim().split(/\s+/).filter(Boolean) ?? [];
    if (first.length && !chain.singles.has(key(first[first.length - 1]))) return null;
    let short = null;
    for (let i = 0; i < TRIES; i++) {
        const words = walk(chain, first.length ? first : [pick(chain.starts)]);
        const text = words.join(' ').slice(0, 1800);
        if (words.length <= Math.max(1, first.length) || chain.source.includes(key(text))) continue;
        if (words.length >= 4) return text;
        short ??= text;
    }
    return short;
}

const topicWords = (text) => new Set(key(text).match(/[\p{L}\p{N}]{4,}/gu) ?? []);

function generateAbout(chain, about) {
    const topics = topicWords(about);
    if (!topics.size) return generate(chain);
    let fallback = null;
    for (let i = 0; i < 12; i++) {
        const text = generate(chain);
        if (!text) continue;
        if ([...topicWords(text)].some((word) => topics.has(word))) return text;
        fallback ??= text;
    }
    const known = [...topics].filter((word) => chain.singles.has(word));
    return (known.length ? generate(chain, pick(known)) : null) ?? fallback;
}

function generateDialogue(chain, lineCount) {
    const cast = [...SPEAKERS].sort(() => Math.random() - 0.5).slice(0, lineCount > 5 ? 3 : 2);
    const lines = [];
    for (let i = 0; i < lineCount; i++) {
        const previous = lines[lines.length - 1];
        const topics = previous ? topicWords(previous.text) : new Set();
        let text = null;
        for (let attempt = 0; attempt < 8; attempt++) {
            const candidate = generate(chain);
            if (!candidate || lines.some((line) => line.text === candidate)) continue;
            text ??= candidate;
            if (!topics.size || [...topicWords(candidate)].some((word) => topics.has(word))) {
                text = candidate;
                break;
            }
        }
        if (!text) break;
        const others = cast.filter((name) => name !== previous?.speaker);
        lines.push({ speaker: cast.length === 2 ? cast[i % 2] : pick(others), text });
    }
    return lines.length >= 2 ? lines : null;
}

async function getChain(guildId) {
    const corpus = await loadCorpus(guildId);
    if (corpus.messages.length < MIN_MESSAGES) return { count: corpus.messages.length, chain: null };
    corpus.chain ??= buildChain(corpus.messages.map((entry) => entry.text));
    return { count: corpus.messages.length, chain: corpus.chain };
}

async function countMessages(guildId) {
    return (await loadCorpus(guildId)).messages.length;
}

const learnableText = (message) => (message.content.startsWith(getPrefix(message.guild.id)) ? null : cleanText(message.content));
const toEntry = (message, text) => ({ id: message.id, author: message.author.id, channel: baseChannel(message.channel).id, text });
const byAge = (a, b) => a.id.length - b.id.length || (a.id < b.id ? -1 : 1);

async function learn(message) {
    const guildId = message.guild.id;
    const allowed = (config) => config.enabled && !config.optedOut.includes(message.author.id) && canLearnFrom(message.channel, config);
    if (!allowed(await store.get(guildId))) return false;
    const text = learnableText(message);
    const corpus = await loadCorpus(guildId);
    if (!allowed(await store.get(guildId))) return false;

    const index = corpus.messages.findIndex((entry) => entry.id === message.id);
    if (index !== -1) {
        if (corpus.messages[index].text === text) return true;
        if (text) corpus.messages[index].text = text;
        else corpus.messages.splice(index, 1);
        changed(corpus);
        return true;
    }
    if (!text) return false;
    corpus.messages.push(toEntry(message, text));
    if (corpus.messages.length > MAX_MESSAGES) corpus.messages.splice(0, corpus.messages.length - MAX_MESSAGES);
    changed(corpus);
    return true;
}

function studyChannels(guild, config) {
    const me = guild.members.me;
    return [...guild.channels.cache.values()]
        .filter((channel) => TALK_CHANNEL_TYPES.includes(channel.type) && canLearnFrom(channel, config)
            && channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory]))
        .sort((a, b) => Number(config.talkChannels.includes(b.id)) - Number(config.talkChannels.includes(a.id)));
}

async function addPast(guild, channel, page, run) {
    const corpus = await loadCorpus(guild.id);
    const config = await store.get(guild.id);
    if (studying.get(guild.id) !== run || !config.enabled || !canLearnFrom(channel, config)) return 0;
    const known = new Set(corpus.messages.map((entry) => entry.id));
    const entries = page
        .filter((message) => !message.author.bot && !message.system && !known.has(message.id) && !config.optedOut.includes(message.author.id))
        .map((message) => [message, learnableText(message)])
        .filter(([, text]) => text)
        .map(([message, text]) => toEntry(message, text));
    const room = MAX_MESSAGES - corpus.messages.length;
    if (room <= 0 || !entries.length) return 0;
    const added = entries.sort(byAge).slice(-room);
    corpus.messages = [...corpus.messages, ...added].sort(byAge);
    changed(corpus);
    return added.length;
}

async function study(guild, { channel = null, limit = STUDY.default } = {}) {
    if (studying.has(guild.id)) return { error: 'I\'m already reading past messages here. Give me a moment.' };
    const config = await store.get(guild.id);
    if (!config.enabled) return { error: 'Remix isn\'t on in this server. Turn it on with `/setup remix` first.' };
    if (channel && !canLearnFrom(channel, config)) return { error: `I'm not set to learn from ${channel}. Change that with \`/setup remix\` or in the dashboard.` };
    const channels = studyChannels(guild, config).filter((c) => !channel || c.id === channel.id);
    if (!channels.length) return { error: `I need the \`View Channel\` and \`Read Message History\` permissions in ${channel ?? 'a channel I learn from'}.` };

    const run = Symbol('study');
    studying.set(guild.id, run);
    let learned = 0;
    let scanned = 0;
    let failed = 0;
    let queue = channels.map((c) => ({ channel: c, before: undefined }));
    try {
        while (queue.length && learned < limit && scanned < STUDY.maxScanned && studying.get(guild.id) === run) {
            const next = [];
            for (const item of queue) {
                if (learned >= limit || scanned >= STUDY.maxScanned || studying.get(guild.id) !== run) break;
                const page = await item.channel.messages.fetch({ limit: 100, before: item.before, cache: false }).catch((error) => {
                    console.error(`[remix] couldn't read ${item.channel.id}:`, error.message);
                    return null;
                });
                if (!page) failed++;
                if (!page?.size || studying.get(guild.id) !== run) continue;
                scanned += page.size;
                const messages = [...page.values()].sort(byAge);
                learned += await addPast(guild, item.channel, messages, run);
                if (page.size === 100) next.push({ channel: item.channel, before: messages[0].id });
            }
            queue = next;
            if (await countMessages(guild.id) >= MAX_MESSAGES) break;
        }
        const stopped = studying.get(guild.id) !== run;
        if (!stopped) await flushCorpus(guild.id, await loadCorpus(guild.id));
        return { learned, scanned, failed, stopped, total: await countMessages(guild.id) };
    } finally {
        if (studying.get(guild.id) === run) studying.delete(guild.id);
    }
}

function canTalkIn(channel) {
    const needed = [PermissionFlagsBits.ViewChannel, channel.isThread() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages];
    return Boolean(channel.permissionsFor(channel.guild.members.me)?.has(needed));
}

async function remember(guildId, sent) {
    await store.update(guildId, (data) => { data.recent = [...data.recent, sent.id].slice(-MAX_RECENT); });
}

function readCall(message) {
    const id = message.client.user.id;
    const mentioned = new RegExp(`<@!?${id}>`).test(message.content);
    const match = message.content.trim().match(new RegExp(`^(?:<@!?${id}>|(?:${CALL_NAMES.join('|')})(?=\\s|$))[\\s,:]*([\\s\\S]*)$`, 'i'));
    if (!match) return { mentioned, request: false };

    const rest = match[1].trim();
    const [first = '', ...others] = rest.toLowerCase().split(/\s+/);
    const isCommand = !others.length && message.client.commands.some((command) => command.name === first || command.aliases?.includes(first));
    return { mentioned, request: (mentioned && !rest) || first === 'download' || isCommand || /https?:\/\//i.test(rest) };
}

async function maybeReply(message) {
    const guildId = message.guild.id;
    const config = await store.get(guildId);
    if (!config.enabled || !config.talkChannels.includes(baseChannel(message.channel)?.id)) return;
    if (message.content.startsWith(getPrefix(guildId))) return;

    const { mentioned, request } = readCall(message);
    if (request) return;

    const toMe = config.replyToReplies && (mentioned || config.recent.includes(message.reference?.messageId));
    if (!toMe && (config.optedOut.includes(message.author.id) || Math.random() * 100 >= config.replyChance)) return;
    if (Date.now() - (lastReplyAt.get(message.channel.id) ?? 0) < REPLY_GAP_MS || !canTalkIn(message.channel)) return;
    lastReplyAt.set(message.channel.id, Date.now());

    const { chain } = await getChain(guildId);
    const text = chain && generateAbout(chain, cleanText(message.content) ?? '');
    if (!text) return;
    await remember(guildId, await message.reply({ content: text, allowedMentions: { parse: [], repliedUser: false } }));
}

function timedText(chain, dialogues) {
    const lines = dialogues && Math.random() < DIALOGUE_CHANCE ? generateDialogue(chain, 3 + Math.floor(Math.random() * 4)) : null;
    if (!lines) return generate(chain);
    return lines.map(({ speaker, text }) => `**${speaker}:** ${text.length > 250 ? `${text.slice(0, 249)}…` : text}`).join('\n');
}

async function postTimed(client, now = Date.now()) {
    for (const [guildId, raw] of Object.entries(await store.all())) {
        const guild = client.guilds.cache.get(guildId);
        if (!raw?.enabled || !raw.everyMinutes || !guild) continue;
        const config = await store.get(guildId);
        for (const channelId of config.talkChannels) {
            const last = lastTimedAt.get(channelId);
            if (last === undefined) lastTimedAt.set(channelId, now);
            if (last === undefined || now - last < config.everyMinutes * 60 * 1000) continue;

            const channel = guild.channels.cache.get(channelId);
            if (!channel || !canTalkIn(channel) || config.recent.includes(channel.lastMessageId)) continue;
            try {
                const { chain } = await getChain(guildId);
                const content = chain && timedText(chain, config.dialogues);
                if (!content) continue;
                lastTimedAt.set(channelId, now);
                await remember(guildId, await channel.send({ content, allowedMentions: { parse: [] } }));
            } catch (error) {
                console.error(`[remix] couldn't post in ${channelId}:`, error.message);
            }
        }
    }
}

async function handleRemixMessage(message) {
    if (!message.guild || message.author.bot || message.system || !message.content) return;
    await learn(message);
    await maybeReply(message);
}

async function configure(guild, changes) {
    const config = await store.update(guild.id, (data) => { Object.assign(data, changes); });
    if (!config.enabled) await clearCorpus(guild.id);
    else if ('channels' in changes || 'talkChannels' in changes) await removeWhere(guild.id, (entry) => !canLearnFrom(guild.channels.cache.get(entry.channel), config));
    return config;
}

async function setOptOut(guildId, userId, optedOut) {
    let already = false;
    await store.update(guildId, (data) => {
        already = data.optedOut.includes(userId) === optedOut;
        data.optedOut = data.optedOut.filter((id) => id !== userId);
        if (optedOut) data.optedOut.push(userId);
    });
    const removed = optedOut ? await removeWhere(guildId, (entry) => entry.author === userId) : 0;
    if (removed) await flushCorpus(guildId, await loadCorpus(guildId));
    return { already, removed };
}

async function forgetMessages(guildId, ids) {
    if (!(await store.get(guildId)).enabled) return;
    const gone = new Set(ids);
    await removeWhere(guildId, (entry) => gone.has(entry.id));
}

function registerRemixEvents(client) {
    const report = (error) => console.error('[remix]', error);
    client.on('messageDelete', (message) => {
        if (message.guildId) forgetMessages(message.guildId, [message.id]).catch(report);
    });
    client.on('messageDeleteBulk', (messages) => {
        const guildId = messages.first()?.guildId;
        if (guildId) forgetMessages(guildId, messages.keys()).catch(report);
    });
    client.on('messageUpdate', (_oldMessage, message) => {
        if (!message.guild || message.partial || message.author?.bot || message.system) return;
        store.get(message.guild.id).then(async (config) => {
            if (!config.enabled) return;
            const { messages } = await loadCorpus(message.guild.id);
            if (messages.some((entry) => entry.id === message.id)) await learn(message);
        }).catch(report);
    });
    client.on('guildDelete', (guild) => {
        if (guild.available === false) return;
        store.get(guild.id).then((config) => (config.enabled ? configure(guild, { enabled: false }) : null)).catch(report);
    });
    store.all().then(async (all) => {
        for (const [guildId, config] of Object.entries(all)) {
            if (config?.enabled && !client.guilds.cache.has(guildId)) await configure({ id: guildId }, { enabled: false });
        }
    }).catch(report);
    setInterval(() => flushRemix().catch(report), FLUSH_MS).unref();
    setInterval(() => postTimed(client).catch(report), TICK_MS).unref();
}

module.exports = {
    MAX_MESSAGES,
    MIN_MESSAGES,
    MAX_CHANNELS,
    MAX_TALK_CHANNELS,
    EVERY_MINUTES,
    STUDY,
    CHANNEL_TYPES,
    TALK_CHANNEL_TYPES,
    store,
    cleanText,
    canLearnFrom,
    buildChain,
    generate,
    generateAbout,
    generateDialogue,
    postTimed,
    study,
    getChain,
    countMessages,
    configure,
    clearCorpus,
    setOptOut,
    forgetMessages,
    handleRemixMessage,
    registerRemixEvents,
    flushRemix,
};
