const registry = require('./registry');
const { defineSection } = registry;
const { DEFAULT_PREFIX, VALID_PREFIX, MAX_LENGTH, getPrefix, setPrefix } = require('../prefix');
const social = require('../socialEmbeds');
const { getMessageConfig, updateMessageConfig, DEFAULTS: MEMBER_MESSAGE_DEFAULTS } = require('../welcomeStore');
const { store: bumpStore } = require('../bumpReminders');
const { store: confessionStore } = require('../confessions');
const { store: streakStore } = require('../streaks');
const { PermissionFlagsBits } = require('discord.js');
const colorRoles = require('../colorRoles');
const { perkStore, grantPerks, revokePerks } = require('../boosts');
const path = require('path');
const { readJson, updateJson } = require('../jsonStore');
const { DATA_DIR } = require('../paths');
const trap = require('../events/trapHelper');
const leveling = require('../leveling');
const starboard = require('../starboardHandler');
const tickets = require('../ticketHandler');
const tts = require('../ttsHandler');
const sticky = require('../stickyrolesDbHndlr');
const sports = require('../nflHandler');
const { getJailConfig } = require('../jailHandler');
const jailFeature = require('../features/jail');
const downloads = require('../downloads');
const { ChannelType } = require('discord.js');
const reactionMute = require('../features/reactionMute');
const vm = require('../commands/voicemaster/vmManager');

const guildFile = (guildId, name) => path.join(DATA_DIR, String(guildId), name);
const LOG_CHANNEL_NEEDS = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
const plain = (text) => String(text).replace(/<a?:\w+:\d+>/g, '').replace(/\*\*/g, '').trim();

async function actorUser({ client, actor }) {
    const user = actor?.id ? await client?.users.fetch(actor.id).catch(() => null) : null;
    return { id: actor?.id ?? null, tag: user ? `${user.tag} (dashboard)` : 'the dashboard' };
}

defineSection({
    id: 'general',
    label: 'General',
    description: 'Basic bot settings for this server.',
    fields: [
        {
            key: 'prefix', type: 'string', label: 'Command prefix', default: DEFAULT_PREFIX,
            required: true, minLength: 1, maxLength: MAX_LENGTH, pattern: VALID_PREFIX,
            patternMessage: `The prefix can be 1-${MAX_LENGTH} characters, with no spaces or \` * _ ~ | < > @ # : \\.`,
        },
    ],
    load: async (guildId) => ({ prefix: getPrefix(guildId) }),
    save: async (guildId, values) => {
        if ('prefix' in values) await setPrefix(guildId, values.prefix);
    },
});

defineSection({
    id: 'socialEmbeds',
    label: 'Social embeds',
    description: 'Reply to X, Instagram, TikTok and sandbox links with the post text, photos and videos. By default only links sent as "zekbot <link>" (or zekbot420, zkb, zk, 420 or a ping) are embedded.',
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
        {
            key: 'trigger', type: 'enum', label: 'When to embed', default: 'mention',
            options: [
                { value: 'mention', label: 'Only when someone calls the bot, like "zekbot <link>"' },
                { value: 'auto', label: 'Every X, Instagram, TikTok and sandbox link' },
            ],
        },
        { key: 'x', type: 'boolean', label: 'X / Twitter links', default: true },
        { key: 'instagram', type: 'boolean', label: 'Instagram links', default: true },
        { key: 'tiktok', type: 'boolean', label: 'TikTok links', default: true },
        { key: 'sandbox', type: 'boolean', label: 'sandbox links', default: true },
        { key: 'hideOriginalEmbed', type: 'boolean', label: 'Hide Discord\'s own link preview', default: false },
    ],
    load: (guildId) => social.getConfig(guildId),
    save: (guildId, values) => social.setConfig(guildId, values),
});

function memberMessageSection(kind, label, description) {
    const defaults = MEMBER_MESSAGE_DEFAULTS[kind];
    const embedKeys = ['title', 'description', 'footer', 'color', 'image', 'avatar'];
    return defineSection({
        id: kind,
        label,
        description,
        fields: [
            { key: 'channelId', type: 'channel', label: 'Channel (empty = off)', default: null },
            { key: 'message', type: 'text', label: 'Message text', default: defaults.message, maxLength: 2000 },
            { key: 'embedEnabled', type: 'boolean', label: 'Show embed', default: defaults.embed.enabled },
            { key: 'title', type: 'string', label: 'Embed title', default: defaults.embed.title, maxLength: 256 },
            { key: 'description', type: 'text', label: 'Embed description', default: defaults.embed.description, maxLength: 4000 },
            { key: 'footer', type: 'string', label: 'Embed footer', default: defaults.embed.footer, maxLength: 2048 },
            { key: 'color', type: 'color', label: 'Embed color', default: defaults.embed.color },
            { key: 'image', type: 'url', label: 'Embed image', default: null },
            { key: 'avatar', type: 'boolean', label: 'Show the member\'s avatar', default: defaults.embed.avatar },
        ],
        load: async (guildId) => {
            const config = await getMessageConfig(guildId, kind);
            return {
                channelId: config.channelId,
                message: config.message,
                embedEnabled: config.embed.enabled,
                ...Object.fromEntries(embedKeys.map((key) => [key, config.embed[key]])),
            };
        },
        save: (guildId, values) => updateMessageConfig(guildId, kind, (config) => {
            if ('channelId' in values) config.channelId = values.channelId;
            if ('message' in values) config.message = values.message;
            if ('embedEnabled' in values) config.embed.enabled = values.embedEnabled;
            for (const key of embedKeys) if (key in values) config.embed[key] = values[key];
        }),
    });
}

memberMessageSection('welcome', 'Welcome messages', 'Sent when someone joins. Placeholders: {user} {username} {displayname} {server} {membercount} {membercount_ordinal}.');
memberMessageSection('goodbye', 'Goodbye messages', 'Sent when someone leaves. Same placeholders as welcome messages.');
memberMessageSection('boost', 'Boost messages', 'Sent when someone boosts. Same placeholders as welcome messages, plus {boostcount} and {boostlevel}.');

defineSection({
    id: 'bumpReminders',
    label: 'Bump reminders',
    description: 'Remind the server to bump on DISBOARD and other listing bots.',
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
        { key: 'channelId', type: 'channel', label: 'Reminder channel (empty = where the bump happened)', default: null },
        { key: 'roleId', type: 'role', label: 'Role to ping', default: null },
        { key: 'message', type: 'string', label: 'Reminder text ({bot} and {command} are filled in)', default: null, maxLength: 500 },
    ],
    load: (guildId) => bumpStore.get(guildId),
    save: (guildId, values) => bumpStore.update(guildId, (data) => {
        Object.assign(data, values);
        if (values.enabled === false) data.pending = {};
    }),
});

defineSection({
    id: 'confessions',
    label: 'Confessions',
    description: 'Anonymous confessions posted with /confess.',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Confession channel (empty = off)', default: null },
    ],
    load: (guildId) => confessionStore.get(guildId),
    save: (guildId, values) => confessionStore.update(guildId, (data) => { Object.assign(data, values); }),
});

defineSection({
    id: 'streaks',
    label: 'Message streaks',
    description: 'Members keep a streak by sending a message every day. Streaks are announced in a channel.',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Announcement channel (empty = off)', default: null },
        { key: 'minDays', type: 'number', label: 'Announce from this many days', default: 2, min: 1, max: 365, integer: true },
    ],
    load: (guildId) => streakStore.get(guildId),
    save: (guildId, values) => streakStore.update(guildId, (data) => { Object.assign(data, values); }),
});

const counting = require('../counting');
defineSection({
    id: 'counting',
    label: 'Counting',
    description: 'Members count up from 1 together in a channel. Milestones are celebrated, and a mistake starts the count over. Changing the channel also starts it over, but the record is kept.',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Counting channel (empty = off)', default: null, channelTypes: [ChannelType.GuildText], botNeeds: counting.NEEDS },
        { key: 'allowRepeats', type: 'boolean', label: 'Let the same person count twice in a row', default: false },
        { key: 'count', type: 'number', label: 'Current count', default: 0, readOnly: true },
        { key: 'record', type: 'number', label: 'Server record', default: 0, readOnly: true },
    ],
    load: async (guildId) => {
        const { channelId, allowRepeats, count, record } = await counting.store.get(guildId);
        return { channelId, allowRepeats, count, record };
    },
    save: (guildId, values) => counting.configure(guildId, values),
});

defineSection({
    id: 'colorRoles',
    label: 'Color roles',
    description: 'The reaction panel members use to pick a name color. Add and remove colors with /colorrole.',
    permission: 'ManageRoles',
    fields: [
        {
            key: 'channelId', type: 'channel', label: 'Panel channel (empty = remove the panel)', default: null,
            botNeeds: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.AddReactions, PermissionFlagsBits.ReadMessageHistory],
        },
    ],
    load: async (guildId) => {
        const config = await colorRoles.store.get(guildId);
        return { channelId: config.channelId };
    },
    save: async (guildId, values, { guild }) => {
        if (!('channelId' in values) || !guild) return;
        if (values.channelId === null) await colorRoles.disablePanel(guild);
        else await colorRoles.syncPanel(guild, { channel: guild.channels.cache.get(values.channelId) });
    },
});

defineSection({
    id: 'boostPerks',
    label: 'Booster perks',
    description: 'Roles boosters get while they boost. Booster-only channels are set up with /boostperks channel.',
    fields: [
        { key: 'roles', type: 'roles', label: 'Perk roles', default: [], maxItems: 10, assignable: true },
    ],
    load: async (guildId) => {
        const perks = await perkStore.get(guildId);
        return { roles: perks.roles };
    },
    save: async (guildId, values, { guild }) => {
        if (!('roles' in values)) return;
        const before = (await perkStore.get(guildId)).roles;
        const added = values.roles.filter((id) => !before.includes(id));
        const removed = before.filter((id) => !values.roles.includes(id));
        await perkStore.update(guildId, (data) => { data.roles = values.roles; });
        if (!guild || (!added.length && !removed.length)) return;

        if (added.length) {
            const members = await guild.members.fetch();
            for (const member of members.values()) {
                if (member.premiumSinceTimestamp && !member.user.bot) await grantPerks(member).catch(() => {});
            }
        }
        if (removed.length) {
            const { granted } = await perkStore.get(guildId);
            for (const [userId, roleIds] of Object.entries(granted)) {
                if (roleIds.some((id) => removed.includes(id))) await revokePerks(guild, userId, removed).catch(() => {});
            }
        }
    },
});

defineSection({
    id: 'downloads',
    label: 'Video downloads',
    description: `Lets members download videos (up to ${downloads.MAX_DURATION / 60} minutes) from YouTube, TikTok, X and most other sites with /download. Off by default.`,
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
    ],
    load: (guildId) => downloads.store.get(guildId),
    save: (guildId, values) => downloads.store.update(guildId, (data) => { Object.assign(data, values); }),
});

defineSection({
    id: 'modlog',
    label: 'Mod log',
    description: 'Where moderation actions, deleted and edited messages, and AutoMod alerts are logged.',
    permission: 'Administrator',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Mod log channel (empty = off)', default: null, botNeeds: LOG_CHANNEL_NEEDS },
    ],
    load: async (guildId) => ({ channelId: (await trap.readGuildConfig(guildId)).channelId }),
    save: (guildId, values) => trap.writeGuildConfig(guildId, values),
});

defineSection({
    id: 'trap',
    label: 'Honeypot',
    description: 'Anyone who posts in the honeypot channel is banned, unless they have an exempt role. Create it with the honeytrap setup command.',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Honeypot channel', default: null, readOnly: true },
        { key: 'exemptRoles', type: 'roles', label: 'Roles that can post without being banned', default: [], maxItems: 25 },
        { key: 'banCount', type: 'number', label: 'People banned by the honeypot', default: 0, readOnly: true },
    ],
    load: async (guildId) => {
        const config = await trap.readGuildConfig(guildId);
        return { channelId: config.trapChannelId, exemptRoles: config.trapExemptRoleIds, banCount: config.trapBanCount };
    },
    save: (guildId, values) => trap.writeGuildConfig(guildId, { trapExemptRoleIds: values.exemptRoles }),
});

defineSection({
    id: 'leveling',
    label: 'Leveling',
    description: 'Members earn XP for chatting and being in voice, level up, and get roles at set levels. Turning it off keeps everyone\'s XP.',
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
        { key: 'channelId', type: 'channel', label: 'Level-up announcement channel (empty = where they leveled up)', default: null, botNeeds: LOG_CHANNEL_NEEDS },
        { key: 'xpMin', type: 'number', label: 'Least XP per message', default: 10, min: leveling.XP_LIMITS.min, max: leveling.XP_LIMITS.max - 1, integer: true },
        { key: 'xpMax', type: 'number', label: 'Most XP per message', default: 30, min: leveling.XP_LIMITS.min + 1, max: leveling.XP_LIMITS.max, integer: true },
        { key: 'leaderboard', type: 'boolean', label: 'Leaderboard', default: true },
        {
            key: 'roles', type: 'list', label: 'Level roles', default: [], maxItems: 50, uniqueBy: 'level',
            fields: [
                { key: 'level', type: 'number', label: 'Level', required: true, min: 1, max: 1000, integer: true },
                { key: 'roleId', type: 'role', label: 'Role', required: true, assignable: true },
            ],
        },
    ],
    validate: (values, { before, changes }) => {
        if (!values.enabled && !before.enabled) {
            const changed = ['channelId', 'xpMin', 'xpMax', 'leaderboard'].find((key) => key in changes && changes[key] !== before[key]);
            if (changed) return { message: 'Turn leveling on to change this.', field: changed };
        }
        if (!('xpMin' in changes) && !('xpMax' in changes)) return null;
        return values.xpMin >= values.xpMax ? { message: 'Least XP per message has to be lower than the most.', field: 'xpMin' in changes ? 'xpMin' : 'xpMax' } : null;
    },
    load: async (guildId) => {
        const [config, roles] = await Promise.all([leveling.getConfig(guildId), leveling.getLevelRoles(guildId)]);
        return {
            enabled: Boolean(config),
            channelId: config?.level_channel ?? null,
            xpMin: config?.xp_min,
            xpMax: config?.xp_max,
            leaderboard: config?.lb_enabled,
            roles: roles.map((row) => ({ level: row.level, roleId: row.role_id })),
        };
    },
    save: async (guildId, values) => {
        const current = await registry.getSectionValues(guildId, 'leveling');
        const next = { ...current, ...values };
        const configKeys = ['enabled', 'channelId', 'xpMin', 'xpMax', 'leaderboard'];
        if (configKeys.some((key) => key in values)) {
            if (next.enabled) {
                await leveling.setConfig(guildId, { levelChannel: next.channelId, xpMin: next.xpMin, xpMax: next.xpMax, lbEnabled: next.leaderboard });
            } else if (current.enabled) {
                await leveling.disableLeveling(guildId);
            }
        }
        if ('roles' in values) await leveling.replaceLevelRoles(guildId, values.roles);
    },
});

defineSection({
    id: 'starboard',
    label: 'Starboard',
    description: 'Messages that get enough reactions are reposted to the starboard channel.',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Starboard channel (empty = off)', default: null, botNeeds: LOG_CHANNEL_NEEDS },
        { key: 'threshold', type: 'number', label: 'Reactions needed', default: 3, min: 1, max: 1000, integer: true },
        { key: 'allowSelf', type: 'boolean', label: 'Count people starring their own message', default: false },
        {
            key: 'emoji', type: 'string', label: 'Reaction emoji (an emoji, or a custom one like <:name:id>)', default: '⭐', required: true, maxLength: 100,
            validate: (value) => (starboard.parseReactionEmoji(value) ? null : 'That isn\'t an emoji.'),
        },
    ],
    load: async (guildId) => {
        const config = await starboard.readConfig(guildId);
        const { id, name, animated } = config.reactionEmoji;
        return { channelId: config.channelId, threshold: config.threshold, allowSelf: config.allowSelf, emoji: id ? `<${animated ? 'a' : ''}:${name}:${id}>` : name };
    },
    save: (guildId, values) => starboard.updateConfig(guildId, (config) => {
        if ('channelId' in values) config.channelId = values.channelId;
        if ('threshold' in values) config.threshold = values.threshold;
        if ('allowSelf' in values) config.allowSelf = values.allowSelf;
        if ('emoji' in values) config.reactionEmoji = starboard.parseReactionEmoji(values.emoji);
    }),
});

const { CONFIG_PATH: BIRTHDAY_FILE } = require('../features/birthdays');
defineSection({
    id: 'birthdays',
    label: 'Birthdays',
    description: 'Members set their birthday with /birthday set. On the day they get the birthday role and an announcement.',
    permission: 'ManageRoles',
    alsoNeeds: ['ManageGuild'],
    fields: [
        { key: 'channelId', type: 'channel', label: 'Announcement channel (empty = off)', default: null },
        { key: 'roleId', type: 'role', label: 'Birthday role', default: null, assignable: true },
    ],
    load: async (guildId) => (await readJson(BIRTHDAY_FILE, {}))[guildId] ?? {},
    save: (guildId, values) => updateJson(BIRTHDAY_FILE, {}, (all) => {
        all[guildId] = { ...(all[guildId] ?? {}), ...values, updatedAt: new Date().toISOString() };
        return all;
    }),
});

defineSection({
    id: 'tickets',
    label: 'Tickets',
    description: 'Private support tickets. Turning them on makes the category and transcript log channel if you don\'t pick existing ones. Turning them off keeps open tickets until they\'re closed.',
    fields: [
        { key: 'setUp', type: 'boolean', label: 'Enabled', default: false },
        {
            key: 'categoryId', type: 'channel', label: 'Ticket category (empty = make one; can only be picked when turning tickets on)', default: null,
            channelTypes: [ChannelType.GuildCategory], botNeeds: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels],
        },
        { key: 'supportRoles', type: 'roles', label: 'Support roles (can see and handle tickets)', default: [], maxItems: 10 },
        {
            key: 'logChannelId', type: 'channel', label: 'Transcript log channel (empty = make one when turning tickets on)', default: null,
            botNeeds: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles],
        },
        { key: 'maxOpenPerUser', type: 'number', label: 'Open tickets each member can have', default: 1, min: 1, max: 10, integer: true },
        {
            key: 'transcriptFormat', type: 'enum', label: 'Transcripts in the log channel', default: 'html',
            options: [
                { value: 'html', label: 'HTML page (looks like Discord)' },
                { value: 'txt', label: 'Text file (.txt)' },
                { value: 'both', label: 'Both' },
                { value: 'none', label: 'Don\'t save transcripts' },
            ],
        },
        { key: 'dmTranscript', type: 'boolean', label: 'Send the opener a copy when their ticket closes', default: true },
        {
            key: 'panelChannelId', type: 'channel', label: '"Open a ticket" panel channel (changing it posts a new panel, empty = remove it)', default: null,
            botNeeds: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks],
        },
    ],
    validate: (values, { before, changes }) => {
        if (!values.setUp) {
            if (before.setUp || Object.keys(changes).every((key) => key === 'setUp')) return null;
            return 'Turn tickets on to change their settings.';
        }
        if (!values.supportRoles.length) return { message: 'Tickets need at least one support role.', field: 'supportRoles' };
        if (before.setUp && 'categoryId' in changes && changes.categoryId !== before.categoryId) {
            return { message: 'The ticket category can only be picked when turning tickets on. Turn them off and on again to move it.', field: 'categoryId' };
        }
        if (before.setUp && changes.logChannelId === null) return { message: 'Tickets need a transcript log channel.', field: 'logChannelId' };
        return null;
    },
    load: async (guildId) => {
        const config = await tickets.getTicketConfig(guildId);
        if (!config) return {};
        return {
            setUp: true,
            categoryId: config.category_id,
            supportRoles: config.supportRoleIds,
            logChannelId: config.log_channel_id,
            maxOpenPerUser: config.max_open_per_user,
            panelChannelId: config.panel_channel_id,
            transcriptFormat: config.transcript_format ?? 'html',
            dmTranscript: config.dm_transcript !== false,
        };
    },
    save: async (guildId, values, context) => {
        const { guild, before } = context;
        if (!guild) return;
        if (values.setUp === false) {
            if (before.setUp) await tickets.deleteTicketConfig(guildId);
            return;
        }

        if (!before.setUp) {
            const result = await tickets.setupTickets(guild, {
                categoryId: values.categoryId ?? null,
                logChannelId: values.logChannelId ?? null,
                supportRoleIds: values.supportRoles,
                setupBy: (await actorUser(context)).tag,
            });
            if (result.error) throw new registry.SettingsError(plain(result.error));
            await tickets.updateTicketSettings(guild, {
                maxOpenPerUser: values.maxOpenPerUser,
                transcriptFormat: values.transcriptFormat,
                dmTranscript: values.dmTranscript,
            });
        } else {
            await tickets.updateTicketSettings(guild, {
                supportRoleIds: values.supportRoles,
                logChannelId: values.logChannelId,
                maxOpenPerUser: values.maxOpenPerUser,
                transcriptFormat: values.transcriptFormat,
                dmTranscript: values.dmTranscript,
            });
        }

        if ('panelChannelId' in values) {
            const result = await tickets.movePanel(guild, values.panelChannelId);
            if (result.error) throw new registry.SettingsError(plain(result.error), 'panelChannelId');
        }
    },
});

defineSection({
    id: 'tts',
    label: 'Text to speech',
    description: 'While the bot is in voice with /tts, messages in the voice channel\'s chat are read out. You can add one more text channel to read from.',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Extra channel to read out (empty = only the voice chat)', default: null },
    ],
    load: (guildId) => tts.getTtsConfig(guildId),
    save: (guildId, values) => tts.setTtsChannel(guildId, values.channelId),
});

defineSection({
    id: 'stickyRoles',
    label: 'Sticky roles',
    description: 'Members who leave and come back get these roles back.',
    permission: 'ManageGuild',
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
        { key: 'roles', type: 'roles', label: 'Sticky roles', default: [], maxItems: 25, assignable: true },
    ],
    load: async (guildId) => {
        const [enabled, roles] = await Promise.all([sticky.getStickyRolesEnabled(guildId), sticky.getStickyRoles(guildId)]);
        return { enabled, roles: roles.map((row) => row.role_id) };
    },
    save: async (guildId, values) => {
        if ('enabled' in values) await sticky.setStickyRolesEnabled(guildId, values.enabled);
        if ('roles' in values) {
            const before = (await sticky.getStickyRoles(guildId)).map((row) => row.role_id);
            for (const id of before.filter((r) => !values.roles.includes(r))) await sticky.removeStickyRole(guildId, id);
            for (const id of values.roles.filter((r) => !before.includes(r))) await sticky.addStickyRole(guildId, id);
        }
    },
});

defineSection({
    id: 'sportsAlerts',
    label: 'Sports alerts',
    description: 'Where members who made this their home server get pinged about the NFL and NBA players and teams they follow.',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Alert channel (empty = DM them instead)', default: null },
    ],
    load: async (guildId) => ({ channelId: await sports.getNotifyChannel(guildId) }),
    save: (guildId, values) => sports.setNotifyChannel(guildId, values.channelId),
});

defineSection({
    id: 'jail',
    label: 'Jail',
    description: 'Jailed members lose their roles and can only see the jail channel until they\'re unjailed or their time runs out. Turning it on makes a "Jailed" role and a #jail channel and hides every other channel from that role. Turning it off releases everyone in jail and deletes the role and channel.',
    permission: 'ManageGuild',
    fields: [
        { key: 'setUp', type: 'boolean', label: 'Enabled', default: false },
        { key: 'channelId', type: 'channel', label: 'Jail channel', default: null, readOnly: true },
        { key: 'roleId', type: 'role', label: 'Jail role', default: null, readOnly: true },
    ],
    load: async (guildId) => {
        const config = await getJailConfig(guildId);
        return config ? { setUp: true, channelId: config.jail_channel_id, roleId: config.jail_role_id } : {};
    },
    save: async (guildId, values, { guild, before }) => {
        if (!guild || !('setUp' in values) || values.setUp === before.setUp) return;
        const me = guild.members.me;
        if (!me.permissions.has([PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageChannels])) {
            throw new registry.SettingsError('I need Manage Roles and Manage Channels to set up or remove the jail.', 'setUp');
        }
        const result = values.setUp ? await jailFeature.setupJail({ guild, manageHint: '' }) : await jailFeature.removeJail(guild);
        if (result.error) throw new registry.SettingsError(plain(result.error), 'setUp');
    },
});

defineSection({
    id: 'reactionMute',
    label: 'Reaction mute',
    description: 'A role that stops members reacting anywhere, given with /reactionmute. Turning it on blocks reactions for the role in every channel, using the role you pick or a new "Reaction Muted" role. Turning it off deletes a role the bot made, or lifts the block from one you picked.',
    permission: 'ManageRoles',
    fields: [
        { key: 'setUp', type: 'boolean', label: 'Enabled', default: false },
        { key: 'roleId', type: 'role', label: 'Reaction muted role (empty = make one; can only be picked when turning it on)', default: null, assignable: true },
    ],
    validate: (values, { before, changes }) => {
        if (!('roleId' in changes) || changes.roleId === before.roleId) return null;
        if (!values.setUp) return { message: 'Turn reaction mute on to pick its role.', field: 'roleId' };
        if (before.setUp) return { message: 'The role can only be picked when turning reaction mute on. Turn it off and on again to switch roles.', field: 'roleId' };
        return null;
    },
    load: async (guildId) => {
        const config = await reactionMute.readConfig(guildId);
        return config?.roleId ? { setUp: true, roleId: config.roleId } : {};
    },
    save: async (guildId, values, context) => {
        const { guild, before } = context;
        if (!guild || !('setUp' in values) || values.setUp === before.setUp) return;
        const moderator = await actorUser(context);
        const result = values.setUp
            ? await reactionMute.setup({ guild, moderator, role: values.roleId ? guild.roles.cache.get(values.roleId) : null })
            : await reactionMute.teardown({ guild, moderator });
        if (result.error) throw new registry.SettingsError(plain(result.error));
    },
});

defineSection({
    id: 'voicemaster',
    label: 'VoiceMaster',
    description: 'Members join the Join to Create channel to get their own temporary voice channel in the category. Turning it on makes that channel; turning it off deletes it and every temporary channel.',
    permission: 'Administrator',
    fields: [
        { key: 'setUp', type: 'boolean', label: 'Enabled', default: false },
        { key: 'joinChannelId', type: 'channel', label: 'Join to Create channel', default: null, readOnly: true, channelTypes: [ChannelType.GuildVoice] },
        {
            key: 'categoryId', type: 'channel', label: 'Category (changing it moves the Join to Create channel)', default: null,
            channelTypes: [ChannelType.GuildCategory], botNeeds: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels],
        },
    ],
    validate: (values, { before, changes }) => {
        if (values.setUp && !values.categoryId) return { message: 'Pick a category for VoiceMaster.', field: 'categoryId' };
        if (!values.setUp && !before.setUp && 'categoryId' in changes) return { message: 'Turn VoiceMaster on to pick its category.', field: 'categoryId' };
        return null;
    },
    load: async (guildId) => {
        const config = await readJson(guildFile(guildId, 'voicemaster.json'), null);
        return config?.joinChannelId ? { setUp: true, joinChannelId: config.joinChannelId, categoryId: config.categoryId ?? null } : {};
    },
    save: async (guildId, values, context) => {
        const { guild, client, before } = context;
        if (!guild || !client) return;
        const { tag } = await actorUser(context);
        if (values.setUp === false) {
            if (before.setUp) await vm.removeVoiceMaster(client, guild, tag);
            return;
        }

        const category = guild.channels.cache.get(values.categoryId ?? before.categoryId);
        let result = null;
        if (!before.setUp) result = await vm.createJoinChannel(client, guild, category, tag);
        else if ('categoryId' in values && values.categoryId !== before.categoryId) result = await vm.moveVoiceMaster(client, guild, category, tag);
        if (result?.error) throw new registry.SettingsError(plain(result.error), 'categoryId');
    },
});

const appeals = require('../appeals');
defineSection({
    id: 'appeals',
    label: 'Ban appeals',
    description: 'People banned with /ban get an "Appeal this ban" button in their DM. Appeals are posted in the channel for anyone with Ban Members to accept or deny.',
    permission: 'BanMembers',
    fields: [
        { key: 'channelId', type: 'channel', label: 'Appeal channel (empty = off)', default: null, botNeeds: LOG_CHANNEL_NEEDS },
        { key: 'pingRoleId', type: 'role', label: 'Role to ping for new appeals', default: null },
        { key: 'cooldownDays', type: 'number', label: 'Days to wait after a denied appeal', default: 7, min: 0, max: 365, integer: true },
        {
            key: 'questions', type: 'list', label: 'Questions', default: [], maxItems: appeals.MAX_QUESTIONS,
            fields: [{ key: 'question', type: 'string', label: 'Question', required: true, maxLength: 100 }],
        },
    ],
    load: async (guildId) => {
        const config = await appeals.store.get(guildId);
        return { ...config, questions: config.questions.map((question) => ({ question })) };
    },
    save: (guildId, values) => appeals.store.update(guildId, (data) => {
        for (const key of ['channelId', 'pingRoleId', 'cooldownDays']) if (key in values) data[key] = values[key];
        if ('questions' in values) data.questions = values.questions.length ? values.questions.map((q) => q.question) : appeals.DEFAULT_QUESTIONS;
    }),
});

const badges = require('../badges');
defineSection({
    id: 'badges',
    label: 'Badges',
    description: 'Give a role to members wearing this server\'s tag or with certain text in their custom status, and take it back when they stop. Status text needs the Presence Intent.',
    permission: 'ManageRoles',
    fields: [
        { key: 'roleId', type: 'role', label: 'Badge role (empty = off)', default: null, assignable: true },
        { key: 'serverTag', type: 'boolean', label: 'Count people wearing the server tag', default: true },
        {
            key: 'texts', type: 'list', label: 'Status text to look for', default: [], maxItems: badges.MAX_TEXTS,
            fields: [{ key: 'text', type: 'string', label: 'Text', required: true, minLength: 2, maxLength: 100 }],
        },
        { key: 'logChannelId', type: 'channel', label: 'Log channel', default: null },
    ],
    load: async (guildId) => {
        const config = await badges.store.get(guildId);
        return { ...config, texts: config.texts.map((text) => ({ text })) };
    },
    save: async (guildId, values, { guild }) => {
        await badges.store.update(guildId, (data) => {
            if ('roleId' in values && values.roleId !== data.roleId) data.granted = [];
            for (const key of ['roleId', 'serverTag', 'logChannelId']) if (key in values) data[key] = values[key];
            if ('texts' in values) data.texts = values.texts.map((t) => t.text);
        });
        if (guild) await badges.sweep(guild).catch(() => {});
    },
});

const boosterRoles = require('../boosterRoles');
defineSection({
    id: 'boosterRoles',
    label: 'Booster roles',
    description: 'Boosters make their own role with /boosterrole create, and it\'s deleted when they stop boosting.',
    permission: 'ManageRoles',
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
        { key: 'anchorRoleId', type: 'role', label: 'Put new booster roles above this role (empty = right below the bot)', default: null, assignable: true },
    ],
    load: (guildId) => boosterRoles.store.get(guildId),
    save: (guildId, values) => boosterRoles.store.update(guildId, (data) => {
        for (const key of ['enabled', 'anchorRoleId']) if (key in values) data[key] = values[key];
    }),
});

const antinuke = require('../antinuke');
defineSection({
    id: 'antinuke',
    label: 'Anti-nuke',
    description: 'Punishes anyone who deletes channels or roles, bans, kicks or makes webhooks too fast, and undoes risky changes. Only the server owner and people they trust with /antinuke trust can change this.',
    permission: 'Administrator',
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
        {
            key: 'punishment', type: 'enum', label: 'Punishment', default: 'strip',
            options: Object.entries(antinuke.PUNISHMENTS).map(([value, label]) => ({ value, label })),
        },
        { key: 'logChannelId', type: 'channel', label: 'Alert channel (empty = the modlog channel)', default: null, botNeeds: LOG_CHANNEL_NEEDS },
        { key: 'botAdd', type: 'boolean', label: 'Kick bots added by people who aren\'t trusted', default: true },
        { key: 'dangerousPerms', type: 'boolean', label: 'Undo staff permissions or roles handed out by people who aren\'t trusted', default: true },
        { key: 'prune', type: 'boolean', label: 'Punish anyone who prunes members', default: true },
        { key: 'vanity', type: 'boolean', label: 'Punish anyone who changes the vanity link', default: true },
    ],
    validate: async (_values, { guild, actor }) => {
        if (!guild || !actor?.id) return null;
        const config = await antinuke.store.get(guild.id);
        if (actor.id === guild.ownerId || config.whitelist.includes(actor.id)) return null;
        return 'Only the server owner and people they trust can change anti-nuke.';
    },
    load: (guildId) => antinuke.store.get(guildId),
    save: (guildId, values) => antinuke.store.update(guildId, (data) => { Object.assign(data, values); }),
});

const roleProtection = require('../roleProtection');
defineSection({
    id: 'roleCaps',
    label: 'Role caps',
    description: 'Limit how many members can have a role. Anyone who gets it past the limit has it taken back.',
    permission: 'ManageRoles',
    fields: [
        {
            key: 'caps', type: 'list', label: 'Capped roles', default: [], maxItems: roleProtection.MAX_CAPS, uniqueBy: 'roleId',
            fields: [
                { key: 'roleId', type: 'role', label: 'Role', required: true },
                { key: 'max', type: 'number', label: 'Most members', required: true, min: 0, max: 100000, integer: true },
            ],
        },
    ],
    load: async (guildId) => {
        const config = await roleProtection.capStore.get(guildId);
        return { caps: Object.entries(config.caps).map(([roleId, max]) => ({ roleId, max })) };
    },
    save: (guildId, values) => roleProtection.capStore.update(guildId, (data) => {
        if ('caps' in values) data.caps = Object.fromEntries(values.caps.map((c) => [c.roleId, c.max]));
    }),
});

const punishmentMessages = require('../punishmentMessages');
defineSection({
    id: 'punishmentMessages',
    label: 'Punishment messages',
    description: `What members are told when they're punished. Empty uses the default message. Jail messages go in the jail channel; the rest are DMed. Placeholders: ${Object.keys(punishmentMessages.PLACEHOLDERS).join(' ')}.`,
    permission: 'ManageGuild',
    fields: Object.entries(punishmentMessages.KINDS).flatMap(([kind, { label }]) => [
        { key: kind, type: 'text', label: `${label} message`, default: null, maxLength: 2000 },
        { key: `${kind}Enabled`, type: 'boolean', label: `Send ${label.toLowerCase()} messages`, default: true },
    ]),
    load: async (guildId) => {
        const config = await punishmentMessages.store.get(guildId);
        return Object.fromEntries(Object.keys(punishmentMessages.KINDS).flatMap((kind) => [
            [kind, config.messages[kind] ?? null],
            [`${kind}Enabled`, !config.disabled.includes(kind)],
        ]));
    },
    save: (guildId, values) => punishmentMessages.store.update(guildId, (data) => {
        for (const kind of Object.keys(punishmentMessages.KINDS)) {
            if (kind in values) {
                if (values[kind] && values[kind].trim()) data.messages[kind] = values[kind];
                else delete data.messages[kind];
            }
            if (`${kind}Enabled` in values) {
                data.disabled = data.disabled.filter((k) => k !== kind);
                if (!values[`${kind}Enabled`]) data.disabled.push(kind);
            }
        }
    }),
});

const remix = require('../remix');
defineSection({
    id: 'remix',
    label: 'Remix',
    description: `Learns how the server talks and joins in with made-up messages. Keeps the last ${remix.MAX_MESSAGES} messages and starts talking at ${remix.MIN_MESSAGES}. Members can opt out with /remix optout. Turning it off forgets everything it learned.`,
    fields: [
        { key: 'enabled', type: 'boolean', label: 'Enabled', default: false },
        {
            key: 'talkChannels', type: 'channels', label: 'Channels it talks in', default: [],
            maxItems: remix.MAX_TALK_CHANNELS, channelTypes: remix.TALK_CHANNEL_TYPES,
        },
        { key: 'replyChance', type: 'number', label: 'Percent of messages it replies to there', default: 10, min: 0, max: 100, integer: true },
        { key: 'reactChance', type: 'number', label: 'Percent of messages it reacts to there, with emojis people use in the server (0 = never)', default: 5, min: 0, max: 100, integer: true },
        { key: 'replyToReplies', type: 'boolean', label: 'Always answer when someone mentions it or replies to one of its messages', default: true },
        {
            key: 'everyMinutes', type: 'number', label: `Also post every this many minutes while people are chatting (0 = never, or at least ${remix.EVERY_MINUTES.min})`,
            default: 0, min: 0, max: remix.EVERY_MINUTES.max, integer: true,
            validate: (value) => (value && value < remix.EVERY_MINUTES.min ? `Use 0 to turn this off, or at least ${remix.EVERY_MINUTES.min} minutes.` : null),
        },
        { key: 'images', type: 'boolean', label: 'Sometimes caption an image or GIF sent in the channels it learns from instead', default: true },
        {
            key: 'channels', type: 'channels', label: 'Channels it learns from (empty = where it talks, and every channel @everyone can see except age-restricted ones)', default: [],
            maxItems: remix.MAX_CHANNELS, channelTypes: remix.CHANNEL_TYPES, botNeeds: [PermissionFlagsBits.ViewChannel], viewOnly: true,
        },
        { key: 'learned', type: 'number', label: 'Messages learned', default: 0, readOnly: true },
    ],
    validate: (values) => (values.enabled && !values.talkChannels.length ? { message: 'Pick at least one channel for remix to talk in.', field: 'talkChannels' } : null),
    load: async (guildId) => {
        const config = await remix.store.get(guildId);
        const settings = Object.fromEntries(['enabled', 'talkChannels', 'replyChance', 'reactChance', 'replyToReplies', 'everyMinutes', 'images', 'channels'].map((key) => [key, config[key]]));
        return { ...settings, learned: config.enabled ? await remix.countMessages(guildId) : 0 };
    },
    save: async (guildId, values, { guild }) => {
        if (guild) await remix.configure(guild, values);
    },
});

const autoresponder = require('../autoresponder');
const triggerKey = (r) => r.trigger.trim().toLowerCase();

function matchPreviousResponses(previous, next) {
    const byTrigger = new Map(previous.map((r) => [triggerKey(r), r]));
    const kept = new Set(next.map(triggerKey));
    return (r, index) => {
        const same = byTrigger.get(triggerKey(r));
        if (same) return same;
        const renamed = previous.length === next.length ? previous[index] : null;
        return renamed && !kept.has(triggerKey(renamed)) ? renamed : null;
    };
}

defineSection({
    id: 'autoresponder',
    label: 'Auto responses',
    description: 'Reply automatically when someone says something. Placeholders: {user} {username} {displayname} {server} {channel} {membercount}. Reactions, channel limits and deleting the trigger are set with /autoresponder add.',
    fields: [
        {
            key: 'responses', type: 'list', label: 'Responses', default: [], maxItems: autoresponder.MAX_RESPONSES,
            fields: [
                { key: 'trigger', type: 'string', label: 'Trigger', required: true, maxLength: 200 },
                { key: 'response', type: 'text', label: 'Response', maxLength: 2000 },
                {
                    key: 'match', type: 'enum', label: 'Match', default: 'contains',
                    options: Object.entries(autoresponder.MATCH_TYPES).map(([value, label]) => ({ value, label: `Message ${label} the trigger` })),
                },
                { key: 'reply', type: 'boolean', label: 'Reply to the message', default: true },
            ],
        },
    ],
    validate: async (_values, { guildId, changes }) => {
        if (!changes.responses) return null;
        const seen = new Set();
        const previousFor = matchPreviousResponses((await autoresponder.store.get(guildId)).responses, changes.responses);
        for (const [index, r] of changes.responses.entries()) {
            if (seen.has(triggerKey(r))) return { message: `There are two responses for "${r.trigger}".`, field: 'responses' };
            seen.add(triggerKey(r));
            if (!r.response && !previousFor(r, index)?.react) return { message: `"${r.trigger}" needs a response.`, field: 'responses' };
        }
        return null;
    },
    load: async (guildId) => {
        const config = await autoresponder.store.get(guildId);
        return { responses: config.responses.map(({ trigger, response, match, reply }) => ({ trigger, response: response ?? '', match, reply })) };
    },
    save: (guildId, values, { actor }) => autoresponder.store.update(guildId, (data) => {
        if (!('responses' in values)) return;
        const previousFor = matchPreviousResponses(data.responses, values.responses);
        data.responses = values.responses.map((r, index) => ({
            react: null, channels: [], deleteTrigger: false, createdBy: actor?.id ?? null,
            ...(previousFor(r, index) ?? {}),
            trigger: r.trigger,
            response: r.response,
            match: r.match ?? 'contains',
            reply: r.reply,
        }));
    }),
});

const alerts = require('../alerts');
defineSection({
    id: 'alerts',
    label: 'Creator alerts',
    description: `Post in a channel when a creator goes live on Twitch or YouTube, or posts a YouTube video or SoundCloud track. Placeholders: ${alerts.PLACEHOLDERS}. To ping @everyone, use /alerts add.`,
    fields: [
        {
            key: 'alerts', type: 'list', label: 'Creators', default: [], maxItems: alerts.MAX_ALERTS,
            fields: [
                {
                    key: 'type', type: 'enum', label: 'What to post about', required: true, default: 'twitch',
                    options: Object.entries(alerts.TYPES).map(([value, { label }]) => ({ value, label })),
                },
                { key: 'creator', type: 'string', label: 'Twitch username, YouTube @handle, SoundCloud name, or a link', required: true, maxLength: 100 },
                { key: 'channelId', type: 'channel', label: 'Channel to post in', required: true, botNeeds: alerts.NEEDS },
                { key: 'roleId', type: 'role', label: 'Role to ping (empty = nobody)', default: null },
                { key: 'message', type: 'text', label: 'Message (empty = the default one)', default: null, maxLength: alerts.MAX_MESSAGE_LENGTH },
                { key: 'embed', type: 'boolean', label: 'Show the title and preview picture', default: true },
            ],
        },
    ],
    validate: (_values, { guild, actor, before, changes }) => {
        for (const item of changes.alerts ?? []) {
            const creator = alerts.TYPES[item.type].parse(item.creator);
            if (!creator) return { message: `"${item.creator}" doesn't work for ${alerts.TYPES[item.type].label}. Use a Twitch username, YouTube @handle, SoundCloud name, or a link.`, field: 'alerts' };
            const saved = before.alerts.find((alert) => alert.type === item.type && alert.creator === creator);
            if (!guild || !item.roleId || (saved?.roleId === item.roleId && saved.channelId === item.channelId)) continue;
            const channel = guild.channels.cache.get(item.channelId);
            const problem = alerts.pingProblem(channel, guild.roles.cache.get(item.roleId), guild.members.cache.get(actor.id));
            if (problem === 'member') return { message: `You need Mention Everyone in #${channel.name} to have me ping that role.`, field: 'alerts' };
            if (problem === 'bot') return { message: `I can't ping that role in #${channel.name}. Give me Mention Everyone there, or turn on "Allow anyone to @mention this role" in Server Settings > Roles.`, field: 'alerts' };
        }
        return null;
    },
    load: async (guildId) => ({
        alerts: (await alerts.listAlerts(guildId)).map((alert) => ({
            type: alert.platform,
            creator: alert.creator_login,
            channelId: alert.channel_id,
            roleId: alert.role_id,
            message: alert.message,
            embed: alert.show_embed,
        })),
    }),
    save: async (guildId, values) => {
        if (!values.alerts) return;
        const items = values.alerts.map(({ embed, ...item }) => ({ ...item, showEmbed: embed }));
        const result = await alerts.replaceAlerts(guildId, items).catch((error) => {
            if (alerts.isSetupError(error)) return { error: error.message.replaceAll('`', '') };
            throw error;
        });
        if (result.error) throw new registry.SettingsError(result.error, 'alerts');
    },
});

module.exports = registry;
