const {
    AutoModerationActionType,
    AutoModerationRuleEventType,
    AutoModerationRuleTriggerType,
    ChannelType,
    MessageFlags,
} = require('discord.js');
const { readModlogConfig } = require('../../features/modlogConfig');
const { ok, fail } = require('../../ui');

const RULE_NAME = 'zekbot420 AutoMod Mentions';
const MAX_MENTIONS = 50;

module.exports = {
    addSubcommand(builder) {
        return builder
            .setName('mentions')
            .setDescription('Block messages that mention too many people or roles')
            .addIntegerOption((option) => option.setName('max').setDescription(`Most mentions allowed in one message, up to ${MAX_MENTIONS} (0 = turn the filter off)`).setRequired(true).setMinValue(0).setMaxValue(MAX_MENTIONS))
            .addBooleanOption((option) => option.setName('raid_protection').setDescription('Also let Discord detect and block mention raids (default: yes)'))
            .addIntegerOption((option) => option.setName('timeout').setDescription('Also time people out for this many minutes').setMinValue(1).setMaxValue(40320))
            .addBooleanOption((option) => option.setName('alert').setDescription('Post an alert in the modlog channel (default: no)'))
            .addRoleOption((option) => option.setName('exempt_role').setDescription('This role can mention as many as they want'))
            .addChannelOption((option) => option.setName('exempt_channel').setDescription('Mentions aren\'t limited in this channel').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildCategory));
    },

    async execute(interaction) {
        const max = interaction.options.getInteger('max', true);
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const rules = await interaction.guild.autoModerationRules.fetch();
            const existing = rules.find((rule) => rule.name === RULE_NAME);
            const other = rules.find((rule) => rule.triggerType === AutoModerationRuleTriggerType.MentionSpam && rule.name !== RULE_NAME);

            if (!existing && other) {
                return interaction.editReply({
                    content: fail(`This server already has a mention filter called **${other.name}**, and Discord only allows one. Change it in Server Settings > AutoMod, or delete it there and run this again.`),
                    allowedMentions: { parse: [] },
                });
            }

            if (!max) {
                if (!existing) return interaction.editReply(fail('The mention filter is already off.'));
                await existing.delete(`Mention filter turned off by ${interaction.user.tag}`);
                return interaction.editReply(ok('The mention filter is off.'));
            }

            const timeout = interaction.options.getInteger('timeout');
            const exemptRole = interaction.options.getRole('exempt_role');
            const exemptChannel = interaction.options.getChannel('exempt_channel');
            const raidProtection = interaction.options.getBoolean('raid_protection') ?? existing?.triggerMetadata.mentionRaidProtectionEnabled ?? true;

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
                metadata: { customMessage: 'Your message mentions too many people or roles.' },
            }];
            if (timeout) actions.push({ type: AutoModerationActionType.Timeout, metadata: { durationSeconds: timeout * 60 } });
            if (modlog) actions.push({ type: AutoModerationActionType.SendAlertMessage, metadata: { channel: modlog } });

            const options = {
                eventType: AutoModerationRuleEventType.MessageSend,
                triggerMetadata: { mentionTotalLimit: max, mentionRaidProtectionEnabled: raidProtection },
                actions,
                enabled: true,
                exemptRoles: exemptRole ? [exemptRole.id] : existing?.exemptRoles.map((r) => r.id) ?? [],
                exemptChannels: exemptChannel ? [exemptChannel.id] : existing?.exemptChannels.map((c) => c.id) ?? [],
                reason: `Mention filter updated by ${interaction.user.tag}`,
            };

            if (existing) await existing.edit(options);
            else await interaction.guild.autoModerationRules.create({ name: RULE_NAME, triggerType: AutoModerationRuleTriggerType.MentionSpam, ...options });

            const details = [
                `Raid protection: ${raidProtection ? 'on' : 'off'}`,
                timeout ? `Timeout: ${timeout} minute${timeout === 1 ? '' : 's'}` : null,
                modlog ? `Alerts go to ${modlog}` : null,
                options.exemptRoles.length ? `Exempt roles: ${options.exemptRoles.map((id) => `<@&${id}>`).join(', ')}` : null,
                options.exemptChannels.length ? `Exempt channels: ${options.exemptChannels.map((id) => `<#${id}>`).join(', ')}` : null,
            ].filter(Boolean);
            return interaction.editReply({
                content: `${ok(`AutoMod now blocks messages with more than ${max} mention${max === 1 ? '' : 's'}.`)}\n${details.join('\n')}\n-# Members with \`Manage Server\` or \`Administrator\` are never blocked by AutoMod.`,
                allowedMentions: { parse: [] },
            });
        } catch (error) {
            console.error('Failed to update AutoMod mention filter:', error);
            return interaction.editReply(fail('I couldn\'t update the mention filter. Make sure I have `Manage Server`, and that AutoMod is available in this server.'));
        }
    },
};
