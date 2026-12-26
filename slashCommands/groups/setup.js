const { ChannelType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { defineGroup } = require('../../commandGroup');
const { setConfig: setSocialConfig } = require('../../socialEmbeds');
const { store: confessionStore, confessButtons } = require('../../confessions');
const { store: bumpStore } = require('../../bumpReminders');
const { updateMessageConfig } = require('../../welcomeStore');
const colorRoles = require('../../colorRoles');
const { store: streakStore } = require('../../streaks');
const { store: downloadStore } = require('../../downloads');
const remix = require('../../remix');
const counting = require('../../counting');
const { ok, fail, loading } = require('../../ui');

const modlog = require('../moderation/modlog');
const starboard = require('../moderation/starboard');

const textChannelOption = (description, required = true) => ({
    type: 7,
    name: 'channel',
    description,
    required,
    channel_types: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
});

const MANAGE_GUILD = PermissionFlagsBits.ManageGuild.toString();

function missingSendPerms(channel, me, extra = []) {
    const needed = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks, ...extra];
    return !channel.permissionsFor(me)?.has(needed);
}

module.exports = defineGroup({
    name: 'setup',
    description: 'Turn on and configure zekbot420 features',
    defaultMemberPermissions: PermissionFlagsBits.ManageGuild,
    children: [
        { name: 'birthdays', module: require('../moderation/setupbirthdays') },
        {
            name: 'boost',
            description: 'Set the channel where a thank-you message is sent when someone boosts',
            json: {
                options: [textChannelOption('Channel to send boost messages in')],
                default_member_permissions: MANAGE_GUILD,
            },
            async execute(interaction) {
                const channel = interaction.options.getChannel('channel', true);
                if (missingSendPerms(channel, interaction.guild.members.me)) {
                    return interaction.reply({ content: fail(`I need the \`View Channel\`, \`Send Messages\` and \`Embed Links\` permissions in ${channel}.`), flags: MessageFlags.Ephemeral });
                }
                await updateMessageConfig(interaction.guild.id, 'boost', (config) => { config.channelId = channel.id; });
                return interaction.reply({
                    content: ok(`Boost messages will be sent in ${channel}. Customize them with \`/boost edit\` and preview with \`/boost test\`.`) +
                        '\n-# Give boosters roles or private channels with `/boostperks`.',
                    flags: MessageFlags.Ephemeral,
                });
            },
        },
        {
            name: 'bumpreminder',
            description: 'Remind the server to bump on DISBOARD (and other listing bots) when the cooldown ends',
            json: {
                options: [
                    textChannelOption('Where reminders go (default: the channel the bump happened in)', false),
                    { type: 8, name: 'role', description: 'Role to ping when it\'s time to bump' },
                ],
                default_member_permissions: MANAGE_GUILD,
            },
            async execute(interaction) {
                const channel = interaction.options.getChannel('channel');
                const role = interaction.options.getRole('role');
                if (channel && missingSendPerms(channel, interaction.guild.members.me)) {
                    return interaction.reply({ content: fail(`I need to be able to send messages and embeds in ${channel}.`), flags: MessageFlags.Ephemeral });
                }
                await bumpStore.update(interaction.guild.id, (data) => {
                    data.enabled = true;
                    data.channelId = channel?.id ?? null;
                    data.roleId = role?.id ?? null;
                });
                const where = channel ? `in ${channel}` : 'in the channel where the bump happened';
                return interaction.reply({
                    content: ok(`Bump reminders are on. After a successful \`/bump\` I'll remind ${role ?? 'the channel'} ${where} when it's ready again.`) +
                        '\n-# DISBOARD is tracked automatically. Add other listing bots with `/bumpreminder addbot`.',
                    flags: MessageFlags.Ephemeral,
                    allowedMentions: { parse: [] },
                });
            },
        },
        {
            name: 'colorroles',
            description: 'Pick the channel for the color role panel (or let me create #colors)',
            json: {
                options: [textChannelOption('Where the color panel goes (default: I create #colors)', false)],
                default_member_permissions: PermissionFlagsBits.ManageRoles.toString(),
            },
            async execute(interaction) {
                const channel = interaction.options.getChannel('channel');
                const me = interaction.guild.members.me;
                if (!channel && !me.permissions.has(PermissionFlagsBits.ManageChannels)) {
                    return interaction.reply({ content: fail('I need `Manage Channels` to create #colors. Or pick an existing channel.'), flags: MessageFlags.Ephemeral });
                }
                await interaction.reply({ content: loading('Setting up the color panel...'), flags: MessageFlags.Ephemeral });
                try {
                    const config = await colorRoles.store.get(interaction.guild.id);
                    const target = channel ?? interaction.guild.channels.cache.get(config.channelId) ?? null;
                    const panel = await colorRoles.syncPanel(interaction.guild, { createChannel: true, channel: target });
                    return interaction.editReply(ok(`The color panel is in ${panel}. Add colors with \`/colorrole add <name> <color>\` and they show up there.`) +
                        (channel ? '\n-# Members should be able to add reactions there but not chat. Turn off their `Add Reactions` permission so only my reactions show; they can still react to those.' : ''));
                } catch (error) {
                    return interaction.editReply(fail(error.message));
                }
            },
        },
        {
            name: 'confessions',
            description: 'Let members post anonymous confessions in a channel',
            json: {
                options: [textChannelOption('The channel confessions are posted in')],
                default_member_permissions: MANAGE_GUILD,
            },
            async execute(interaction) {
                const channel = interaction.options.getChannel('channel', true);
                if (missingSendPerms(channel, interaction.guild.members.me)) {
                    return interaction.reply({ content: fail(`I need the \`View Channel\`, \`Send Messages\` and \`Embed Links\` permissions in ${channel}.`), flags: MessageFlags.Ephemeral });
                }
                await confessionStore.update(interaction.guild.id, (data) => { data.channelId = channel.id; });

                await channel.send({
                    content: '🤫 **Anonymous confessions are open!** Press **Confess** or use `/confess`. Nobody, including the moderators, can see who wrote a confession.',
                    components: [confessButtons(null)],
                }).catch(() => {});

                return interaction.reply({
                    content: ok(`Confessions will be posted in ${channel}. Members can use \`/confess\` or the Confess button.`) +
                        '\n-# Moderators can stop someone from confessing with `/confession ban <number>` without seeing who it was.',
                    flags: MessageFlags.Ephemeral,
                });
            },
        },
        {
            name: 'downloads',
            description: 'Let members download videos from links with /download',
            json: { options: [], default_member_permissions: MANAGE_GUILD },
            async execute(interaction) {
                await downloadStore.update(interaction.guild.id, (data) => { data.enabled = true; });
                return interaction.reply({
                    content: ok('Downloads are on. Members can use `/download <link>` to get a video from YouTube, TikTok, X and most other sites.') +
                        '\n-# Videos can be up to 4 minutes. Ones too big for this server\'s upload limit get compressed. Turn it off with `/disable downloads`.',
                    flags: MessageFlags.Ephemeral,
                });
            },
        },
        {
            name: 'goodbye',
            description: 'Set the channel where a message is sent when a member leaves',
            json: {
                options: [textChannelOption('Channel to send goodbye messages in')],
                default_member_permissions: MANAGE_GUILD,
            },
            async execute(interaction) {
                const channel = interaction.options.getChannel('channel', true);
                if (missingSendPerms(channel, interaction.guild.members.me)) {
                    return interaction.reply({ content: fail(`I need the \`View Channel\`, \`Send Messages\` and \`Embed Links\` permissions in ${channel}.`), flags: MessageFlags.Ephemeral });
                }
                await updateMessageConfig(interaction.guild.id, 'goodbye', (config) => { config.channelId = channel.id; });
                return interaction.reply({
                    content: ok(`Goodbye messages will be sent in ${channel}. Customize them with \`/goodbye edit\` and preview with \`/goodbye test\`.`),
                    flags: MessageFlags.Ephemeral,
                });
            },
        },
        { name: 'jail', module: require('../moderation/jail/setupjail') },
        { name: 'leveling', module: require('../leveling/levelsetup') },
        {
            name: 'modlog',
            description: 'Set the channel where moderation logs are sent',
            json: {
                options: [textChannelOption('The channel to send modlog messages to')],
                default_member_permissions: PermissionFlagsBits.Administrator.toString(),
            },
            execute: (interaction) => modlog.runSet(interaction),
            absorbs: [modlog],
        },
        {
            name: 'counting',
            description: 'Turn on a channel where members count up from 1 together',
            json: {
                options: [
                    { type: 7, name: 'channel', description: 'Where members count (default: #counting, which I make if needed)', channel_types: [ChannelType.GuildText] },
                    { type: 5, name: 'allow_repeats', description: 'Let the same person count twice in a row (default: off)' },
                ],
                default_member_permissions: MANAGE_GUILD,
            },
            async execute(interaction) {
                const { guild, options } = interaction;
                const deny = (text) => interaction.reply({ content: fail(text), flags: MessageFlags.Ephemeral });
                const current = await counting.store.get(guild.id);
                const me = guild.members.me;
                let channel = options.getChannel('channel') ?? guild.channels.cache.get(current.channelId)
                    ?? guild.channels.cache.find((c) => c.type === ChannelType.GuildText && c.name === 'counting');
                if (channel && !channel.permissionsFor(me)?.has(counting.NEEDS)) {
                    return deny(`I need the \`View Channel\`, \`Send Messages\`, \`Add Reactions\` and \`Read Message History\` permissions in ${channel}.`);
                }
                if (!channel && !me.permissions.has(PermissionFlagsBits.ManageChannels)) return deny('I need the `Manage Channels` permission to make a channel. You can also pick one with `channel`.');

                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                channel ??= await guild.channels.create({
                    name: 'counting', type: ChannelType.GuildText, topic: 'Count up from 1 together, one number per message.', reason: `Counting set up by ${interaction.user.tag}`,
                }).catch(() => null);
                if (!channel) return interaction.editReply(fail('I couldn\'t make the channel. Make one yourself and pick it with `channel`.'));

                const allowRepeats = options.getBoolean('allow_repeats') ?? current.allowRepeats;
                const config = await counting.configure(guild.id, { channelId: channel.id, allowRepeats });
                if (current.channelId !== channel.id) {
                    await channel.send(`🔢 **Let's count!** Send the next number, starting with **1**. A wrong number${allowRepeats ? '' : ' or counting twice in a row'} starts it over.`).catch(() => {});
                }
                return interaction.editReply(ok(`Counting is on in ${channel}. The next number is **${counting.format(config.count + 1)}**, and ${allowRepeats ? 'the same person can count twice in a row' : 'members have to take turns'}.`) +
                    '\n-# Messages that aren\'t just a number are ignored. Anyone can check the count with `/counting`.');
            },
        },
        { name: 'reactionmute', module: require('../moderation/rm/rmsetup') },
        {
            name: 'remix',
            description: 'Let me learn how this server talks and join in with made-up messages',
            json: {
                options: [
                    { type: 7, name: 'channel', description: 'Where I talk (pick more in the dashboard)', channel_types: remix.TALK_CHANNEL_TYPES },
                    { type: 4, name: 'reply_chance', description: 'Percent of messages there I reply to (default: 10, 0 = none)', min_value: 0, max_value: 100 },
                    { type: 4, name: 'react_chance', description: 'Percent of messages there I react to with emojis people use here (default: 5, 0 = none)', min_value: 0, max_value: 100 },
                    { type: 4, name: 'every_minutes', description: `Also post on my own every this many minutes, ${remix.EVERY_MINUTES.min} or more (0 = never, the default)`, min_value: 0, max_value: remix.EVERY_MINUTES.max },
                    { type: 5, name: 'reply_back', description: 'Always answer when someone mentions me or replies to one of my remixes (default: on)' },
                    { type: 5, name: 'images', description: 'Sometimes caption an image or GIF sent here instead of only talking (default: on)' },
                    { type: 7, name: 'learn_from', description: 'Only learn from this channel (pick more in the dashboard)', channel_types: remix.CHANNEL_TYPES },
                    { type: 5, name: 'learn_everywhere', description: 'Learn from every channel @everyone can see, except age-restricted ones (the default)' },
                ],
                default_member_permissions: MANAGE_GUILD,
            },
            async execute(interaction) {
                const { options, guild } = interaction;
                const deny = (text) => interaction.reply({ content: fail(text), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
                const channel = options.getChannel('channel');
                const learnFrom = options.getChannel('learn_from');
                const everywhere = options.getBoolean('learn_everywhere');
                const everyMinutes = options.getInteger('every_minutes');
                const me = guild.members.me;

                if (!channel && !(await remix.store.get(guild.id)).talkChannels.length) return deny('Pick the `channel` I should talk in.');
                if (learnFrom && everywhere) return deny('Pick either `learn_from` or `learn_everywhere`, not both.');
                if (everyMinutes && everyMinutes < remix.EVERY_MINUTES.min) return deny(`\`every_minutes\` has to be 0 or at least ${remix.EVERY_MINUTES.min}.`);
                if (channel && !channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
                    return deny(`I need the \`View Channel\` and \`Send Messages\` permissions in ${channel}.`);
                }
                if (learnFrom && !learnFrom.permissionsFor(me)?.has(PermissionFlagsBits.ViewChannel)) return deny(`I can't see ${learnFrom}.`);

                const changes = { enabled: true };
                if (channel) changes.talkChannels = [channel.id];
                if (learnFrom) changes.channels = [learnFrom.id];
                else if (everywhere) changes.channels = [];
                if (everyMinutes !== null) changes.everyMinutes = everyMinutes;
                for (const [key, value] of [
                    ['replyChance', options.getInteger('reply_chance')],
                    ['reactChance', options.getInteger('react_chance')],
                    ['replyToReplies', options.getBoolean('reply_back')],
                    ['images', options.getBoolean('images')],
                ]) if (value !== null) changes[key] = value;

                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                const config = await remix.configure(guild, changes);
                const list = (ids) => ids.map((id) => `<#${id}>`).join(', ');
                const talks = [
                    config.replyChance ? `reply to ${config.replyChance}% of messages` : null,
                    config.reactChance ? `react to ${config.reactChance}% with emojis people use here` : null,
                    config.replyToReplies ? 'always answer when someone mentions or replies to me' : null,
                    config.everyMinutes ? `post every ${config.everyMinutes} minutes while people are chatting` : null,
                ].filter(Boolean);
                return interaction.editReply({
                    content: ok(`Remix is on in ${list(config.talkChannels)}. ${talks.length ? `I'll ${talks.join(', ').replace(/, ([^,]*)$/, ' and $1')}.` : 'Every way of talking is off, so I\'ll only learn.'}`) +
                        `\nI'm learning from new messages ${config.channels.length ? `in ${list(config.channels)}` : 'there and in every channel @everyone can see, except age-restricted ones'}, and I start talking once I have ${remix.MIN_MESSAGES}. Use \`/remix study\` to learn from past messages too.` +
                        `\n-# Tell your members it's on: I keep the last ${remix.MAX_MESSAGES.toLocaleString('en-US')} messages${config.images ? ` and remember where the last ${remix.MAX_IMAGES} images were sent` : ''}, and anyone can use \`/remix optout\`. ${config.images ? 'Words and images' : 'Words'} from a channel I learn from can show up anywhere I talk.`,
                    allowedMentions: { parse: [] },
                });
            },
        },
        {
            name: 'socialembeds',
            description: 'Reply to X, Instagram, TikTok and sandbox links with the post text, photos and videos',
            json: {
                options: [
                    {
                        type: 3, name: 'trigger', description: 'When to embed (default: only when called)',
                        choices: [
                            { name: 'Only when called, like "zekbot <link>"', value: 'mention' },
                            { name: 'Every X, Instagram, TikTok and sandbox link', value: 'auto' },
                        ],
                    },
                    { type: 5, name: 'x', description: 'Embed X/Twitter links (default: on)' },
                    { type: 5, name: 'instagram', description: 'Embed Instagram links (default: on)' },
                    { type: 5, name: 'tiktok', description: 'Embed TikTok links (default: on)' },
                    { type: 5, name: 'sandbox', description: 'Embed sandbox links (default: on)' },
                    { type: 5, name: 'hide_original', description: 'Hide Discord\'s own link preview (needs Manage Messages)' },
                ],
                default_member_permissions: PermissionFlagsBits.ManageGuild.toString(),
            },
            async execute(interaction) {
                const changes = { enabled: true };
                const x = interaction.options.getBoolean('x');
                const instagram = interaction.options.getBoolean('instagram');
                const tiktok = interaction.options.getBoolean('tiktok');
                const sandbox = interaction.options.getBoolean('sandbox');
                const hide = interaction.options.getBoolean('hide_original');
                const trigger = interaction.options.getString('trigger');
                if (trigger) changes.trigger = trigger;
                if (x !== null) changes.x = x;
                if (instagram !== null) changes.instagram = instagram;
                if (tiktok !== null) changes.tiktok = tiktok;
                if (sandbox !== null) changes.sandbox = sandbox;
                if (hide !== null) changes.hideOriginalEmbed = hide;

                const config = await setSocialConfig(interaction.guild.id, changes);
                const on = [config.x && 'X/Twitter', config.instagram && 'Instagram', config.tiktok && 'TikTok', config.sandbox && 'sandbox'].filter(Boolean);
                const notes = [];
                if (!on.length) notes.push('Every platform is off, so nothing will be embedded.');
                if (config.hideOriginalEmbed && !interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageMessages)) {
                    notes.push('I need `Manage Messages` to hide the original link previews.');
                }

                return interaction.reply({
                    content: ok(`Social embeds are on for ${on.join(', ') || 'nothing'}. ${config.trigger === 'auto'
                        ? "I'll reply to those links with the caption and media."
                        : 'Send `zekbot <link>` (or `zekbot420`, `zkb`, `zk`, `420` or a ping) and I\'ll reply with the caption and media.'}`) +
                        '\n-# Instagram only shares the caption and cover image, so videos and extra photos link back to the post.' +
                        (notes.length ? `\n-# ${notes.join(' ')}` : ''),
                    flags: MessageFlags.Ephemeral,
                });
            },
        },
        {
            name: 'starboard',
            description: 'Set the channel where starred messages appear',
            json: {
                options: [textChannelOption('The starboard channel')],
                default_member_permissions: PermissionFlagsBits.ManageGuild.toString(),
            },
            execute: (interaction) => starboard.runSet(interaction),
            absorbs: [starboard],
        },
        {
            name: 'streaks',
            description: 'Announce daily message streaks in a channel',
            json: {
                options: [
                    textChannelOption('Where "🔥 X day streak" messages go'),
                    { type: 4, name: 'min_days', description: 'Only announce streaks this long or longer (default: 2)', min_value: 1, max_value: 365 },
                ],
                default_member_permissions: MANAGE_GUILD,
            },
            async execute(interaction) {
                const channel = interaction.options.getChannel('channel', true);
                if (missingSendPerms(channel, interaction.guild.members.me)) {
                    return interaction.reply({ content: fail(`I need the \`View Channel\`, \`Send Messages\` and \`Embed Links\` permissions in ${channel}.`), flags: MessageFlags.Ephemeral });
                }
                const minDays = interaction.options.getInteger('min_days') ?? 2;
                await streakStore.update(interaction.guild.id, (data) => { data.channelId = channel.id; data.minDays = minDays; });
                return interaction.reply({
                    content: ok(`Streaks are on. Members who send a message every day build a streak, and I'll post it in ${channel} from day ${minDays} on.`) +
                        '\n-# Days follow each member\'s `/time timezone` (UTC if they haven\'t set one). Members can check theirs with `/streak view`.',
                    flags: MessageFlags.Ephemeral,
                });
            },
        },
        { name: 'voicemaster', module: require('../voicemaster/setupvm') },
        { name: 'welcome', module: require('../moderation/welcomesetup') },
    ],
});
