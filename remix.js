const fs = require('fs');
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const { createGuildStore } = require('./guildDataStore');
const { readJson, writeJsonAtomic, withFileLock } = require('./jsonStore');
const { guildFile } = require('./paths');
const { getPrefix } = require('./prefix');
const { CALL_NAMES } = require('./socialEmbeds');
const remixImages = require('./remixImages');
const remixEmojis = require('./remixEmojis');

const MAX_MESSAGES = 5000;
const MAX_IMAGES = 500;
const MAX_EMOJI_MESSAGES = 2000;
const MIN_EMOJI_MESSAGES = 10;
const MIN_MESSAGES = 50;
const MAX_TEXT = 500;
const MAX_WORDS = 35;
const MAX_CHANNELS = 25;
const MAX_TALK_CHANNELS = 10;
const EVERY_MINUTES = { min: 5, max: 7 * 24 * 60 };
const MAX_RECENT = 100;
const REPLY_GAP_MS = 3000;
const REACT_GAP_MS = 3000;
const IMAGE_CHANCE = 0.25;
const IMAGE_TRIES = 3;
const TICK_MS = 60 * 1000;
const STUDY = { default: 1000, max: MAX_MESSAGES, maxScanned: 10000 };
const FLUSH_MS = 60 * 1000;
const IDLE_MS = 30 * 60 * 1000;
const TRIES = 40;
const CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice, ChannelType.GuildForum];
const TALK_CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice];
const PRIVATE_INFO = /[\w.+-]@[\w-]+\.\w{2}|(?:\d[\s().-]?){7}/;
const CUSTOM_EMOJI = /^<a?:\w+:\d+>$/;

const store = createGuildStore('remix.json', () => ({
    enabled: false,
    channels: [],
    talkChannels: [],
    replyChance: 10,
    reactChance: 5,
    replyToReplies: true,
    everyMinutes: 0,
    images: true,
    optedOut: [],
    recent: [],
}));

const corpora = new Map();
const lastReplyAt = new Map();
const lastReactAt = new Map();
const lastTimedAt = new Map();
const studying = new Map();
let captioning = false;

const corpusFile = (guildId) => guildFile(guildId, 'remixMessages.json');
const imagesFile = (guildId) => guildFile(guildId, 'remixImages.json');
const emojisFile = (guildId) => guildFile(guildId, 'remixEmojis.json');

const emojisFromMessages = (messages) => messages
    .map(({ id, author, channel, text }) => ({ id, author, channel, emojis: remixEmojis.findEmojis(text) }))
    .filter((entry) => entry.emojis.length)
    .slice(-MAX_EMOJI_MESSAGES);

async function loadCorpus(guildId) {
    if (!corpora.has(guildId)) {
        const loading = Promise.all([readJson(corpusFile(guildId), []), readJson(imagesFile(guildId), []), readJson(emojisFile(guildId), null)]).then(([messages, images, emojis]) => ({
            messages: Array.isArray(messages) ? messages : [],
            images: Array.isArray(images) ? images : [],
            emojis: Array.isArray(emojis) ? emojis : emojisFromMessages(Array.isArray(messages) ? messages : []),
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

function setImages(corpus, images) {
    corpus.images = images;
    corpus.dirty = true;
}

function setEmojis(corpus, emojis) {
    corpus.emojis = emojis;
    corpus.dirty = true;
}

async function removeWhere(guildId, matches) {
    const corpus = await loadCorpus(guildId);
    const messages = corpus.messages.filter(matches);
    const images = corpus.images.filter(matches);
    const emojis = corpus.emojis.filter(matches);
    if (messages.length) {
        corpus.messages = corpus.messages.filter((entry) => !matches(entry));
        changed(corpus);
    }
    if (images.length) setImages(corpus, corpus.images.filter((entry) => !matches(entry)));
    if (emojis.length) setEmojis(corpus, corpus.emojis.filter((entry) => !matches(entry)));
    return new Set([...messages, ...images, ...emojis].map((entry) => entry.id)).size;
}

async function clearCorpus(guildId) {
    studying.delete(guildId);
    const corpus = await loadCorpus(guildId).catch(() => null);
    if (corpus) Object.assign(corpus, { messages: [], images: [], emojis: [], dirty: false, chain: null });
    for (const file of [corpusFile(guildId), imagesFile(guildId), emojisFile(guildId)]) await withFileLock(file, () => fs.promises.rm(file, { force: true }));
}

async function flushCorpus(guildId, corpus) {
    if (!corpus.dirty) return;
    corpus.dirty = false;
    try {
        await writeJsonAtomic(corpusFile(guildId), corpus.messages);
        await writeJsonAtomic(imagesFile(guildId), corpus.images);
        await writeJsonAtomic(emojisFile(guildId), corpus.emojis);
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
    if (!text || /```|\|\|/.test(text) || PRIVATE_INFO.test(text.replace(/<[^<>\s]+>|https?:\/\/\S+/g, ''))) return null;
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

async function getChain(guildId) {
    const corpus = await loadCorpus(guildId);
    if (corpus.messages.length < MIN_MESSAGES) return { count: corpus.messages.length, chain: null };
    corpus.chain ??= buildChain(corpus.messages.map((entry) => entry.text));
    return { count: corpus.messages.length, chain: corpus.chain };
}

async function countMessages(guildId) {
    return (await loadCorpus(guildId)).messages.length;
}

async function countImages(guildId) {
    return (await loadCorpus(guildId)).images.length;
}

async function countEmojis(guildId) {
    return (await loadCorpus(guildId)).emojis.length;
}

async function favoriteEmojis(channel, limit) {
    const { emojis } = await loadCorpus(channel.guild.id);
    const usable = emojis.map((entry) => ({ ...entry, emojis: entry.emojis.filter((emoji) => remixEmojis.usableEmoji(channel, emoji)) }));
    return remixEmojis.topEmojis(usable, limit);
}

const learnableText = (message) => (message.content.startsWith(getPrefix(message.guild.id)) ? null : cleanText(message.content));
const toEntry = (message, text) => ({ id: message.id, author: message.author.id, channel: baseChannel(message.channel).id, text });
const hasLearnableImage = (message) => !message.content.startsWith(getPrefix(message.guild.id)) && remixImages.hasImage(message);
const toImageEntry = (message) => ({
    id: message.id, author: message.author.id, channel: baseChannel(message.channel).id,
    ...(message.channel.isThread() ? { thread: message.channel.id } : {}),
});
const learnableEmojis = (message) => (message.content.startsWith(getPrefix(message.guild.id)) ? [] : remixEmojis.findEmojis(message.content));
const toEmojiEntry = (message, emojis) => ({ id: message.id, author: message.author.id, channel: baseChannel(message.channel).id, emojis });
const byAge = (a, b) => a.id.length - b.id.length || (a.id < b.id ? -1 : 1);

function learnImage(corpus, message, config) {
    const known = corpus.images.some((entry) => entry.id === message.id);
    const usable = config.images && hasLearnableImage(message);
    if (usable && !known) setImages(corpus, [...corpus.images, toImageEntry(message)].slice(-MAX_IMAGES));
    else if (!usable && known) setImages(corpus, corpus.images.filter((entry) => entry.id !== message.id));
}

function learnEmojis(corpus, message, config) {
    const known = corpus.emojis.find((entry) => entry.id === message.id);
    const emojis = config.reactChance ? learnableEmojis(message) : [];
    if (known && emojis.join() === known.emojis.join()) return;
    if (known && emojis.length) setEmojis(corpus, corpus.emojis.map((entry) => (entry === known ? { ...entry, emojis } : entry)));
    else if (known) setEmojis(corpus, corpus.emojis.filter((entry) => entry !== known));
    else if (emojis.length) setEmojis(corpus, [...corpus.emojis, toEmojiEntry(message, emojis)].slice(-MAX_EMOJI_MESSAGES));
}

async function learn(message) {
    const guildId = message.guild.id;
    const allowed = (config) => config.enabled && !config.optedOut.includes(message.author.id) && canLearnFrom(message.channel, config);
    if (!allowed(await store.get(guildId))) return false;
    const text = learnableText(message);
    const corpus = await loadCorpus(guildId);
    const config = await store.get(guildId);
    if (!allowed(config)) return false;
    learnImage(corpus, message, config);
    learnEmojis(corpus, message, config);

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

function addPastImages(corpus, messages, config) {
    const room = MAX_IMAGES - corpus.images.length;
    if (!config.images || room <= 0) return 0;
    const known = new Set(corpus.images.map((entry) => entry.id));
    const added = messages.filter((message) => !known.has(message.id) && hasLearnableImage(message)).map(toImageEntry).sort(byAge).slice(-room);
    if (added.length) setImages(corpus, [...corpus.images, ...added].sort(byAge));
    return added.length;
}

function addPastEmojis(corpus, messages, config) {
    const room = MAX_EMOJI_MESSAGES - corpus.emojis.length;
    if (!config.reactChance || room <= 0) return 0;
    const known = new Set(corpus.emojis.map((entry) => entry.id));
    const added = messages
        .filter((message) => !known.has(message.id))
        .map((message) => toEmojiEntry(message, learnableEmojis(message)))
        .filter((entry) => entry.emojis.length)
        .sort(byAge)
        .slice(-room);
    if (added.length) setEmojis(corpus, [...corpus.emojis, ...added].sort(byAge));
    return added.length;
}

async function addPast(guild, channel, page, run) {
    const corpus = await loadCorpus(guild.id);
    const config = await store.get(guild.id);
    if (studying.get(guild.id) !== run || !config.enabled || !canLearnFrom(channel, config)) return { learned: 0, images: 0, emojis: 0 };
    const usable = page.filter((message) => !message.author.bot && !message.system && !config.optedOut.includes(message.author.id));
    const images = addPastImages(corpus, usable, config);
    const emojis = addPastEmojis(corpus, usable, config);
    const known = new Set(corpus.messages.map((entry) => entry.id));
    const entries = usable
        .filter((message) => !known.has(message.id))
        .map((message) => [message, learnableText(message)])
        .filter(([, text]) => text)
        .map(([message, text]) => toEntry(message, text));
    const room = MAX_MESSAGES - corpus.messages.length;
    if (room <= 0 || !entries.length) return { learned: 0, images, emojis };
    const added = entries.sort(byAge).slice(-room);
    corpus.messages = [...corpus.messages, ...added].sort(byAge);
    changed(corpus);
    return { learned: added.length, images, emojis };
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
    let images = 0;
    let emojis = 0;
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
                const added = await addPast(guild, item.channel, messages, run);
                learned += added.learned;
                images += added.images;
                emojis += added.emojis;
                if (page.size === 100) next.push({ channel: item.channel, before: messages[0].id });
            }
            queue = next;
            if (await countMessages(guild.id) >= MAX_MESSAGES && (!config.images || await countImages(guild.id) >= MAX_IMAGES)) break;
        }
        const stopped = studying.get(guild.id) !== run;
        if (!stopped) await flushCorpus(guild.id, await loadCorpus(guild.id));
        return { learned, images, emojis, scanned, failed, stopped, total: await countMessages(guild.id) };
    } finally {
        if (studying.get(guild.id) === run) studying.delete(guild.id);
    }
}

function canTalkIn(channel) {
    const needed = [PermissionFlagsBits.ViewChannel, channel.isThread() ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages];
    return Boolean(channel.permissionsFor(channel.guild.members.me)?.has(needed));
}

function makeCaption(chain, about) {
    let caption = '';
    for (let i = 0; i < 5; i++) {
        caption = remixImages.toCaption(generateAbout(chain, about)) || caption;
        if (caption && !caption.endsWith('…')) break;
    }
    return caption;
}

async function fetchImage(guild, entry) {
    const id = entry.thread ?? entry.channel;
    const channel = guild.channels.cache.get(id) ?? await guild.channels.fetch(id);
    const image = remixImages.findImage(await channel.messages.fetch({ message: entry.id, force: true, cache: false }));
    if (!image) throw Object.assign(new Error('That message has no image anymore.'), { userFacing: true });
    return image;
}

async function captionRemembered(channel, config, chain, about = '') {
    const { guild } = channel;
    if (captioning) return null;
    captioning = true;
    try {
        const corpus = await loadCorpus(guild.id);
        const allowed = corpus.images.filter((entry) => {
            const source = guild.channels.cache.get(entry.channel);
            return canLearnFrom(source, config) && (!source.nsfw || baseChannel(channel).nsfw);
        });
        for (let i = 0; i < IMAGE_TRIES && allowed.length; i++) {
            const [entry] = allowed.splice(Math.floor(Math.random() * allowed.length), 1);
            const caption = makeCaption(chain, about);
            if (!caption) return null;
            try {
                const file = await remixImages.captionImage(await fetchImage(guild, entry), caption);
                if (corpus.images.includes(entry)) return file;
            } catch (error) {
                const unusable = error.userFacing || [10003, 10008].includes(error.code) || /HTTP 4\d\d|too large/.test(error.message);
                if (unusable) setImages(corpus, corpus.images.filter((other) => other !== entry));
                else console.error(`[remix] couldn't caption the image in ${entry.id}:`, error.message);
            }
        }
        return null;
    } finally {
        captioning = false;
    }
}

async function remixImage(channel, config, chain, about = '') {
    if (!config.images || Math.random() >= IMAGE_CHANCE || !remixImages.isAvailable()) return null;
    if (!channel.permissionsFor(channel.guild.members.me)?.has(PermissionFlagsBits.AttachFiles)) return null;
    return captionRemembered(channel, config, chain, about);
}

async function imageProblem(channel, attachment = null) {
    const { guild } = channel;
    const config = await store.get(guild.id);
    if (!config.enabled) return 'Remix isn\'t on in this server. Turn it on with `/setup remix` first.';
    if (!config.images) return 'Image captions are off here. Turn them on with `/setup remix` or in the dashboard.';
    if (!config.talkChannels.includes(baseChannel(channel)?.id)) return `I can only do that where remix talks: ${config.talkChannels.map((id) => `<#${id}>`).join(' ')}`;
    if (!remixImages.isAvailable()) return 'Image editing isn\'t set up on this bot yet.';
    if (attachment && !remixImages.isUsable(attachment)) return 'I can\'t use that image. Send a PNG, JPEG, GIF, WebP or AVIF up to 8 MB and 4096 pixels wide or tall, without a spoiler.';
    if (await countMessages(guild.id) < MIN_MESSAGES) return `I need to learn ${MIN_MESSAGES} messages first. Use \`/remix study\` to learn from past ones.`;
    if (!attachment && !(await countImages(guild.id))) return 'I don\'t remember any images yet. Attach one, or use `/remix study` to find past ones.';
    if (captioning) return 'I\'m already captioning an image. Try again in a moment.';
    return null;
}

async function imageNow(channel, attachment = null) {
    const { chain } = await getChain(channel.guild.id);
    if (!chain) return null;
    if (!attachment) return captionRemembered(channel, await store.get(channel.guild.id), chain);
    const caption = makeCaption(chain, '');
    if (!caption || captioning) return null;
    captioning = true;
    try {
        return await remixImages.captionImage({ url: attachment.url, video: false }, caption);
    } catch (error) {
        if (!error.userFacing) console.error('[remix] couldn\'t caption an uploaded image:', error.message);
        return null;
    } finally {
        captioning = false;
    }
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
    if (!chain) return;
    const about = cleanText(message.content) ?? '';
    const image = await remixImage(message.channel, config, chain, about);
    const content = image ? undefined : generateAbout(chain, about);
    if (!image && !content) return;
    await remember(guildId, await message.reply({ content, files: image ? [image] : [], allowedMentions: { parse: [], repliedUser: false } }));
}

async function maybeReact(message) {
    const { channel, guild } = message;
    const config = await store.get(guild.id);
    if (!config.enabled || !config.reactChance || !config.talkChannels.includes(baseChannel(channel)?.id)) return;
    if (message.content.startsWith(getPrefix(guild.id)) || config.optedOut.includes(message.author.id) || readCall(message).request) return;
    if (Math.random() * 100 >= config.reactChance) return;
    if (Date.now() - (lastReactAt.get(channel.id) ?? 0) < REACT_GAP_MS || !remixEmojis.canReactIn(channel)) return;
    lastReactAt.set(channel.id, Date.now());

    const corpus = await loadCorpus(guild.id);
    const entries = corpus.emojis.filter((entry) => entry.id !== message.id);
    if (entries.length < MIN_EMOJI_MESSAGES) return;
    const topics = topicWords(cleanText(message.content) ?? '');
    const related = new Set(topics.size
        ? corpus.messages.filter((entry) => [...topicWords(entry.text)].some((word) => topics.has(word))).map((entry) => entry.id)
        : []);
    const emoji = remixEmojis.pickEmoji(entries, related, (candidate) => remixEmojis.usableEmoji(channel, candidate));
    if (!emoji) return;
    try {
        await message.react(emoji);
    } catch (error) {
        if (error.code === 10014) {
            setEmojis(corpus, corpus.emojis
                .map((entry) => ({ ...entry, emojis: entry.emojis.filter((other) => other !== emoji) }))
                .filter((entry) => entry.emojis.length));
        } else if (![10008, 90001].includes(error.code)) {
            console.error(`[remix] couldn't react in ${channel.id}:`, error.message);
        }
    }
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
                if (!chain) continue;
                lastTimedAt.set(channelId, now);
                const image = await remixImage(channel, config, chain);
                const content = image ? undefined : generate(chain);
                if (!image && !content) continue;
                await remember(guildId, await channel.send({ content, files: image ? [image] : [], allowedMentions: { parse: [] } }));
            } catch (error) {
                console.error(`[remix] couldn't post in ${channelId}:`, error.message);
            }
        }
    }
}

async function handleRemixMessage(message) {
    if (!message.guild || message.author.bot || message.system) return;
    await learn(message);
    await Promise.all([message.content ? maybeReply(message) : null, maybeReact(message)]);
}

async function configure(guild, changes) {
    const before = await store.get(guild.id);
    const config = await store.update(guild.id, (data) => { Object.assign(data, changes); });
    if (!config.enabled) await clearCorpus(guild.id);
    else if ('channels' in changes || 'talkChannels' in changes) await removeWhere(guild.id, (entry) => !canLearnFrom(guild.channels.cache.get(entry.channel), config));
    if (config.enabled && !config.images) setImages(await loadCorpus(guild.id), []);
    if (config.enabled && !config.reactChance) setEmojis(await loadCorpus(guild.id), []);
    else if (config.enabled && !before.reactChance) {
        const corpus = await loadCorpus(guild.id);
        setEmojis(corpus, emojisFromMessages(corpus.messages));
    }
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
            const { messages, images, emojis } = await loadCorpus(message.guild.id);
            if ([...messages, ...images, ...emojis].some((entry) => entry.id === message.id)) await learn(message);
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
    MAX_IMAGES,
    MAX_EMOJI_MESSAGES,
    MIN_EMOJI_MESSAGES,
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
    remixImage,
    imageProblem,
    imageNow,
    remember,
    postTimed,
    study,
    getChain,
    countMessages,
    countImages,
    countEmojis,
    favoriteEmojis,
    configure,
    clearCorpus,
    setOptOut,
    forgetMessages,
    handleRemixMessage,
    registerRemixEvents,
    flushRemix,
};
