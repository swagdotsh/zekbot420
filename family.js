const path = require('path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, EmbedBuilder, MessageFlags } = require('discord.js');
const { readJson, updateJson } = require('./jsonStore');
const { DATA_DIR } = require('./paths');

const FILE = path.join(DATA_DIR, 'family.json');
const MAX_CHILDREN = 30;
const PROPOSAL_MS = 2 * 60 * 1000;
const MAX_TREE_LINES = 45;
const COLOR = 0xf47fff;

const empty = () => ({ partners: {}, parents: {} });
let cache = null;

async function load() {
    cache ??= { ...empty(), ...(await readJson(FILE, empty())) };
    return cache;
}

async function save(mutate) {
    let result;
    cache = await updateJson(FILE, empty(), async (data) => {
        data.partners ??= {};
        data.parents ??= {};
        result = await mutate(data);
        return data;
    });
    return result;
}

const childrenOf = (data, id) => Object.entries(data.parents).filter(([, p]) => p.id === id).map(([childId, p]) => ({ id: childId, since: p.since }));
const partnerOf = (data, id) => data.partners[id]?.id ?? null;

function parentsOf(data, id) {
    const parent = data.parents[id]?.id;
    if (!parent) return [];
    const other = partnerOf(data, parent);
    return other ? [parent, other] : [parent];
}

function ancestors(data, id, limit = 50) {
    const out = new Set();
    const queue = [id];
    while (queue.length && out.size < limit) {
        for (const parent of parentsOf(data, queue.shift())) {
            if (!out.has(parent)) {
                out.add(parent);
                queue.push(parent);
            }
        }
    }
    return out;
}

function familyChildren(data, id) {
    const ids = new Set(childrenOf(data, id).map((c) => c.id));
    const partner = partnerOf(data, id);
    if (partner) for (const c of childrenOf(data, partner)) ids.add(c.id);
    return [...ids];
}

function descendants(data, id, limit = 500) {
    const out = new Set();
    const queue = [id];
    while (queue.length && out.size < limit) {
        for (const child of familyChildren(data, queue.shift())) {
            if (!out.has(child)) {
                out.add(child);
                queue.push(child);
            }
        }
    }
    return out;
}

function related(data, a, b) {
    if (ancestors(data, a).has(b) || descendants(data, a).has(b)) return true;
    const parentsA = parentsOf(data, a);
    return parentsA.length > 0 && parentsOf(data, b).some((p) => parentsA.includes(p));
}

function marryProblem(data, user, target) {
    if (target.id === user.id) return 'You can\'t marry yourself.';
    if (target.bot) return 'Bots can\'t get married.';
    if (partnerOf(data, user.id)) return `You're already married to <@${partnerOf(data, user.id)}>.`;
    if (partnerOf(data, target.id)) return `**${target.username}** is already married.`;
    if (related(data, user.id, target.id)) return 'You can\'t marry family.';
    return null;
}

function adoptProblem(data, user, target) {
    if (target.id === user.id) return 'You can\'t adopt yourself.';
    if (target.bot) return 'Bots can\'t be adopted.';
    if (data.parents[target.id]) return `**${target.username}** already has a parent.`;
    if (partnerOf(data, user.id) === target.id) return 'You can\'t adopt your partner.';
    if (ancestors(data, user.id).has(target.id)) return 'You can\'t adopt someone above you in your family.';
    if (descendants(data, target.id).has(user.id)) return 'You can\'t adopt someone above you in your family.';
    if (childrenOf(data, user.id).length >= MAX_CHILDREN) return `You can have up to ${MAX_CHILDREN} children.`;
    return null;
}

function proposalRow(id, yes, no, disabled = false) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`family:${id}:yes`).setLabel(yes).setStyle(ButtonStyle.Success).setDisabled(disabled),
        new ButtonBuilder().setCustomId(`family:${id}:no`).setLabel(no).setStyle(ButtonStyle.Secondary).setDisabled(disabled),
    );
}

async function propose({ send, edit }, { user, target, question, yes, no, accept, acceptedText, declinedText }) {
    const id = `${user.id}-${Date.now()}`;
    const message = await send({
        content: `<@${target.id}>`,
        embeds: [new EmbedBuilder().setColor(COLOR).setDescription(question)],
        components: [proposalRow(id, yes, no)],
        allowedMentions: { users: [target.id] },
    });

    const click = await message.awaitMessageComponent({
        componentType: ComponentType.Button,
        time: PROPOSAL_MS,
        filter: async (i) => {
            if (!i.customId.startsWith(`family:${id}:`)) return false;
            if (i.user.id === target.id) return true;
            if (i.user.id === user.id && i.customId.endsWith(':no')) return true;
            await i.reply({ content: 'This isn\'t for you.', flags: MessageFlags.Ephemeral }).catch(() => {});
            return false;
        },
    }).catch(() => null);

    const finish = (text, color) => ({ content: null, embeds: [new EmbedBuilder().setColor(color).setDescription(text)], components: [], allowedMentions: { parse: [] } });

    if (!click) {
        await edit(finish(`⌛ **${target.username}** didn't answer in time.`, 0x99aab5)).catch(() => {});
        return;
    }
    if (click.customId.endsWith(':no')) {
        const cancelled = click.user.id === user.id;
        await click.update(finish(cancelled ? `**${user.username}** took it back.` : declinedText, 0x99aab5)).catch(() => {});
        return;
    }

    const problem = await save((data) => {
        const issue = accept.check(data);
        if (!issue) accept.apply(data);
        return issue;
    });
    await click.update(finish(problem ? `Couldn't do that anymore: ${problem}` : acceptedText, problem ? 0xed4245 : COLOR)).catch(() => {});
}

async function marry(io, user, target) {
    const data = await load();
    const problem = marryProblem(data, user, target);
    if (problem) return { error: problem };
    await propose(io, {
        user,
        target,
        question: `💍 **${user.username}** is asking **${target.username}** to marry them!`,
        yes: 'I do',
        no: 'No thanks',
        declinedText: `💔 **${target.username}** said no to **${user.username}**.`,
        acceptedText: `💒 **${user.username}** and **${target.username}** are now married!`,
        accept: {
            check: (d) => marryProblem(d, user, target),
            apply: (d) => {
                const since = Date.now();
                d.partners[user.id] = { id: target.id, since };
                d.partners[target.id] = { id: user.id, since };
            },
        },
    });
    return null;
}

async function adopt(io, user, target) {
    const data = await load();
    const problem = adoptProblem(data, user, target);
    if (problem) return { error: problem };
    await propose(io, {
        user,
        target,
        question: `👶 **${user.username}** wants to adopt **${target.username}**!`,
        yes: 'Yes!',
        no: 'No thanks',
        declinedText: `**${target.username}** doesn't want to be adopted by **${user.username}**.`,
        acceptedText: `🍼 **${user.username}** adopted **${target.username}**!`,
        accept: {
            check: (d) => adoptProblem(d, user, target),
            apply: (d) => { d.parents[target.id] = { id: user.id, since: Date.now() }; },
        },
    });
    return null;
}

async function divorce(user) {
    const partner = await save((data) => {
        const id = partnerOf(data, user.id);
        if (!id) return null;
        delete data.partners[user.id];
        delete data.partners[id];
        return id;
    });
    if (!partner) return { error: 'You aren\'t married.' };
    return { content: `💔 You and <@${partner}> are divorced.`, allowedMentions: { parse: [] } };
}

async function disown(user, target) {
    const done = await save((data) => {
        const parent = data.parents[target.id]?.id;
        if (!parent || (parent !== user.id && partnerOf(data, user.id) !== parent)) return false;
        delete data.parents[target.id];
        return true;
    });
    if (!done) return { error: `**${target.username}** isn't your child.` };
    return { content: `You disowned **${target.username}**.`, allowedMentions: { parse: [] } };
}

async function runaway(user) {
    const parent = await save((data) => {
        const id = data.parents[user.id]?.id;
        if (!id) return null;
        delete data.parents[user.id];
        return id;
    });
    if (!parent) return { error: 'You don\'t have a parent to run away from.' };
    return { content: `🏃 You ran away from <@${parent}>.`, allowedMentions: { parse: [] } };
}

const ts = (ms) => `<t:${Math.floor(ms / 1000)}:R>`;

async function profile(user, resolveName) {
    const data = await load();
    const partner = data.partners[user.id];
    const parents = parentsOf(data, user.id);
    const kids = familyChildren(data, user.id);
    const siblings = data.parents[user.id]
        ? familyChildren(data, data.parents[user.id].id).filter((id) => id !== user.id)
        : [];
    const grandkids = kids.flatMap((id) => familyChildren(data, id));
    const all = new Set([...ancestors(data, user.id), ...descendants(data, user.id)]);
    const name = async (id) => `**${await resolveName(id)}**`;
    const list = async (ids) => (ids.length ? (await Promise.all(ids.slice(0, 15).map(name))).join(', ') + (ids.length > 15 ? ` and ${ids.length - 15} more` : '') : 'None');

    const embed = new EmbedBuilder()
        .setColor(COLOR)
        .setAuthor({ name: `${user.username}'s family`, iconURL: user.displayAvatarURL() })
        .addFields(
            { name: 'Partner', value: partner ? `${await name(partner.id)}, married ${ts(partner.since)}` : 'Single', inline: false },
            { name: parents.length > 1 ? 'Parents' : 'Parent', value: await list(parents), inline: true },
            { name: 'Siblings', value: await list(siblings), inline: true },
            { name: `Children (${kids.length})`, value: await list(kids), inline: false },
        )
        .setFooter({ text: `${all.size} relative${all.size === 1 ? '' : 's'} in the family tree${grandkids.length ? ` · ${grandkids.length} grandchild${grandkids.length === 1 ? '' : 'ren'}` : ''}` });
    return { embeds: [embed], allowedMentions: { parse: [] } };
}

async function tree(user, resolveName) {
    const data = await load();
    let root = user.id;
    for (let i = 0; i < 20 && data.parents[root]; i++) root = data.parents[root].id;
    const lines = [];
    const seen = new Set();

    async function walk(id, depth) {
        if (seen.has(id) || lines.length >= MAX_TREE_LINES) return;
        seen.add(id);
        const partner = partnerOf(data, id);
        if (partner) seen.add(partner);
        const label = async (who) => (who === user.id ? `__**${await resolveName(who)}**__` : await resolveName(who));
        const indent = depth ? `${'\u2003'.repeat(depth - 1)}└ ` : '';
        lines.push(`${indent}${await label(id)}${partner ? ` 💍 ${await label(partner)}` : ''}`);
        for (const child of familyChildren(data, id)) await walk(child, depth + 1);
    }

    await walk(root, 0);
    if (lines.length === 1 && !partnerOf(data, user.id)) return { error: `**${user.username}** doesn't have any family yet.` };
    const more = lines.length >= MAX_TREE_LINES ? '\n…and more' : '';
    return {
        embeds: [new EmbedBuilder().setColor(COLOR).setTitle(`🌳 ${user.username}'s family tree`).setDescription(lines.join('\n') + more)],
        allowedMentions: { parse: [] },
    };
}

function nameResolver(client, guild) {
    const cache = new Map();
    return async (id) => {
        if (cache.has(id)) return cache.get(id);
        const member = guild?.members.cache.get(id);
        const user = member?.user ?? client.users.cache.get(id) ?? await client.users.fetch(id).catch(() => null);
        const name = member?.displayName ?? user?.globalName ?? user?.username ?? 'Unknown';
        cache.set(id, name);
        return name;
    };
}

module.exports = { marry, adopt, divorce, disown, runaway, profile, tree, nameResolver };
