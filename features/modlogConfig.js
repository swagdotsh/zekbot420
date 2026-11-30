const fsp = require('fs/promises');
const path = require('path');
const { readJson, updateJson } = require('../jsonStore');
const { DATA_DIR, guildFile } = require('../paths');

const LEGACY_PATH = path.join(DATA_DIR, 'modlogConfig.json');
const cache = new Map();
let migration = null;

const configPath = (guildId) => guildFile(guildId, 'modlog.json');

function normalize(raw) {
    const data = raw && typeof raw === 'object' ? raw : {};
    return {
        channelId: data.channelId ?? null,
        trapChannelId: data.trapChannelId ?? null,
        trapExemptRoleIds: Array.isArray(data.trapExemptRoleIds) ? data.trapExemptRoleIds : [],
        trapBanCount: Number.isInteger(data.trapBanCount) ? data.trapBanCount : 0,
    };
}

async function migrateLegacy() {
    const legacy = await readJson(LEGACY_PATH, null).catch(() => null);
    if (!legacy || typeof legacy !== 'object') return;

    for (const [guildId, channelId] of Object.entries(legacy)) {
        if (!guildId) continue;
        await updateJson(configPath(guildId), null, (current) => current ?? { channelId: String(channelId) });
    }
    console.info(`legacy modlogConfig.json was migrated to per-guild folders (legacy file kept): ${LEGACY_PATH}`);
}

async function readModlogConfig(guildId) {
    if (!guildId) return normalize(null);
    migration ??= migrateLegacy().catch((err) => console.error('Failed to migrate legacy modlog config:', err));
    await migration;

    const file = configPath(guildId);
    const mtimeMs = (await fsp.stat(file).catch(() => null))?.mtimeMs ?? -1;
    const cached = cache.get(file);
    if (cached && cached.mtimeMs === mtimeMs) return structuredClone(cached.config);

    const config = normalize(await readJson(file, null).catch(() => null));
    cache.set(file, { config, mtimeMs });
    return structuredClone(config);
}

async function updateModlogConfig(guildId, patch) {
    const file = configPath(guildId);
    const next = await updateJson(file, {}, (current) => ({ ...current, ...(typeof patch === 'function' ? patch(normalize(current)) : patch) }));
    cache.delete(file);
    return normalize(next);
}

async function modlogChannel(guild) {
    if (!guild) return null;
    const { channelId } = await readModlogConfig(guild.id);
    return channelId ? guild.channels.cache.get(channelId) ?? null : null;
}

module.exports = { configPath, readModlogConfig, updateModlogConfig, modlogChannel };
