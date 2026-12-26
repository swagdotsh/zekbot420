const {
    AutoModerationActionType,
    AutoModerationRuleEventType,
    AutoModerationRuleTriggerType,
    ChannelType,
    MessageFlags,
} = require('discord.js');
const { readModlogConfig } = require('../../features/modlogConfig');
const { ok, fail } = require('../../ui');

const RULE_NAME = 'zekbot420 AutoMod Links';
const MAX_ALLOWED = 100;
const INVITES = '(?i)(discord\\.gg|discord(app)?\\.com/invite|dsc\\.gg)/[a-z0-9-]+';
const URLS = '(?i)https?://[^\\s<>]+';
const BARE = '(?i)\\b[a-z0-9-]{2,63}\\.(com|net|org|gg|io|xyz|ru|co|me|tv|ly|link|app|dev|site|online|shop|store|live|fun|top|club|info|biz|cc|to|sh|lol)(/\\S*)?\\b';

const MODES = {
    invites: { label: 'Only Discord invites', patterns: [INVITES] },
    links: { label: 'Every link', patterns: [INVITES, URLS, BARE] },
};

function parseAllowed(input) {
    return [...new Set(String(input ?? '')
        .split(/[\s,]+/)
        .map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''))
        .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d)))];
}

function savedAllowed(rule) {
    return (rule?.triggerMetadata?.allowList ?? []).filter((entry) => !entry.startsWith('*.')).map((entry) => entry.replace(/^\*|\*$/g, ''));
}

module.exports = {
    addSubcommand(builder) {
        return builder
            .setName('links')
            .setDescription('Block links or Discord invites with Discord\'s AutoMod')
            .addStringOption((option) => option.setName('block').setDescription('What to block').setRequired(true).addChoices(
                { name: MODES.links.label, value: 'links' },
                { name: MODES.invites.label, value: 'invites' },
                { name: 'Nothing (turn the filter off)', value: 'off' },
            ))
            .addStringOption((option) => option.setName('allowed').setDescription('Sites that are fine, like youtube.com, tenor.com, spotify.com').setMaxLength(1500))
            .addIntegerOption((option) => option.setName('timeout').setDescription('Also time people out for this many minutes').setMinValue(1).setMaxValue(40320))
            .addBooleanOption((option) => option.setName('alert').setDescription('Post an alert in the modlog channel (default: no)'))
            .addRoleOption((option) => option.setName('exempt_role').setDescription('This role can post links'))
            .addChannelOption((option) => option.setName('exempt_channel').setDescription('Links are fine in this channel').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildCategory));
    },

    async execute(interaction) {
        const mode = interaction.options.getString('block', true);
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const rules = await interaction.guild.autoModerationRules.fetch();
            const existing = rules.find((rule) => rule.name === RULE_NAME);

            if (mode === 'off') {
                if (!existing) return interaction.editReply(fail('The link filter is already off.'));
                await existing.delete(`Link filter turned off by ${interaction.user.tag}`);
                return interaction.editReply(ok('The link filter is off.'));
            }

            const allowedInput = interaction.options.getString('allowed');
            const allowed = allowedInput === null ? savedAllowed(existing) : parseAllowed(allowedInput);
            if (allowedInput !== null && !allowed.length) return interaction.editReply(fail('I couldn\'t find any sites in `allowed`. Write them like `youtube.com, tenor.com`.'));
            if (allowed.length > MAX_ALLOWED / 2) return interaction.editReply(fail(`You can allow up to ${MAX_ALLOWED / 2} sites.`));
            const timeout = interaction.options.getInteger('timeout');
            const exemptRole = interaction.options.getRole('exempt_role');
            const exemptChannel = interaction.options.getChannel('exempt_channel');

            let modlog = null;
            if (interaction.options.getBoolean('alert')) {
                const channelId = (await readModlogConfig(interaction.guild.id)).channelId;
                modlog = channelId ? await interaction.guild.channels.fetch(channelId).catch(() => null) : null;
                if (!modlog) return interaction.editReply(fail('Alerts need a modlog channel. Set one with `/setup modlog` first.'));
            }
            if (timeout && !interaction.guild.members.me.permissions.has('ModerateMembers')) {
                return interaction.editReply(fail('I need the `Timeout Members` permission to time people out.'));
            }

            const actions = [{
                type: AutoModerationActionType.BlockMessage,
                metadata: { customMessage: mode === 'invites' ? 'Server invites aren\'t allowed here.' : 'Links aren\'t allowed here.' },
            }];
            if (timeout) actions.push({ type: AutoModerationActionType.Timeout, metadata: { durationSeconds: timeout * 60 } });
            if (modlog) actions.push({ type: AutoModerationActionType.SendAlertMessage, metadata: { channel: modlog } });

            const options = {
                eventType: AutoModerationRuleEventType.MessageSend,
                triggerMetadata: {
                    regexPatterns: MODES[mode].patterns,
                    allowList: allowed.flatMap((d) => [`*${d}*`, `*.${d}*`]).slice(0, MAX_ALLOWED),
                },
                actions,
                enabled: true,
                exemptRoles: exemptRole ? [exemptRole.id] : existing?.exemptRoles.map((r) => r.id) ?? [],
                exemptChannels: exemptChannel ? [exemptChannel.id] : existing?.exemptChannels.map((c) => c.id) ?? [],
                reason: `Link filter updated by ${interaction.user.tag}`,
            };

            if (existing) await existing.edit(options);
            else await interaction.guild.autoModerationRules.create({ name: RULE_NAME, triggerType: AutoModerationRuleTriggerType.Keyword, ...options });

            const details = [
                allowed.length ? `Allowed: ${allowed.join(', ')}` : null,
                timeout ? `Timeout: ${timeout} minute${timeout === 1 ? '' : 's'}` : null,
                modlog ? `Alerts go to ${modlog}` : null,
                options.exemptRoles.length ? `Exempt roles: ${options.exemptRoles.map((id) => `<@&${id}>`).join(', ')}` : null,
                options.exemptChannels.length ? `Exempt channels: ${options.exemptChannels.map((id) => `<#${id}>`).join(', ')}` : null,
            ].filter(Boolean);
            return interaction.editReply({
                content: `✅ AutoMod now blocks ${mode === 'invites' ? 'Discord invites' : 'links'}.${details.length ? `\n${details.join('\n')}` : ''}\n-# Members with \`Manage Server\` or \`Administrator\` are never blocked by AutoMod.`,
                allowedMentions: { parse: [] },
            });
        } catch (error) {
            console.error('Failed to update AutoMod link filter:', error);
            return interaction.editReply('I couldn\'t update the link filter. Make sure I have `Manage Server`, and that the server hasn\'t hit Discord\'s AutoMod rule limit. <:smirk2:1498272372539785286>');
        }
    },
};
