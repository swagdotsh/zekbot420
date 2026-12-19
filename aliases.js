const path = require('path');
const { readJson, updateJson } = require('./jsonStore');
const { DATA_DIR } = require('./paths');

const FILE = path.join(DATA_DIR, 'aliases.json');
const MAX_ALIASES = 25;
const MAX_LENGTH = 300;
const NAME = /^[a-z0-9_-]{1,32}$/;

let cache = null;

async function load() {
    cache ??= await readJson(FILE, {});
    return cache;
}

async function listAliases(userId) {
    return { ...((await load())[userId] ?? {}) };
}

async function getAlias(userId, name) {
    return (await load())[userId]?.[name.toLowerCase()] ?? null;
}

function validate(name, command, isCommand) {
    const clean = String(name ?? '').toLowerCase().trim();
    if (!NAME.test(clean)) return { error: 'Alias names can be 1-32 letters, numbers, `-` or `_`, with no spaces.' };
    if (isCommand(clean)) return { error: `\`${clean}\` is already a command, so it can't be an alias.` };
    const text = String(command ?? '').trim().replace(/^[,./!?$]+/, '');
    if (!text) return { error: 'Tell me what the alias should run, like `fm` or `ban @user spam`.' };
    if (text.length > MAX_LENGTH) return { error: `Aliases can be at most ${MAX_LENGTH} characters.` };
    const target = text.split(/\s+/)[0].toLowerCase();
    if (!isCommand(target)) return { error: `\`${target}\` isn't a command I know.` };
    return { name: clean, command: text };
}

async function setAlias(userId, name, command) {
    let error = null;
    const next = await updateJson(FILE, {}, (all) => {
        const mine = all[userId] ?? {};
        if (!(name in mine) && Object.keys(mine).length >= MAX_ALIASES) {
            error = `You can have up to ${MAX_ALIASES} aliases. Remove one first.`;
            return all;
        }
        mine[name] = command;
        all[userId] = mine;
        return all;
    });
    cache = next;
    return error ? { error } : { ok: true };
}

async function removeAlias(userId, name) {
    let removed = false;
    cache = await updateJson(FILE, {}, (all) => {
        if (all[userId]?.[name] !== undefined) {
            delete all[userId][name];
            if (!Object.keys(all[userId]).length) delete all[userId];
            removed = true;
        }
        return all;
    });
    return removed;
}

function expandAlias(alias, args) {
    const parts = alias.split(/\s+/);
    return { commandName: parts[0].toLowerCase(), args: [...parts.slice(1), ...args] };
}

module.exports = { MAX_ALIASES, listAliases, getAlias, validate, setAlias, removeAlias, expandAlias };
