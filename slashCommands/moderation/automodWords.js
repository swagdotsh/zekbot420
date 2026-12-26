const {
    ActionRowBuilder,
    AutoModerationActionType,
    AutoModerationRuleEventType,
    AutoModerationRuleTriggerType,
    InteractionContextType,
    ModalBuilder,
    PermissionFlagsBits,
    SlashCommandBuilder,
    TextInputBuilder,
    TextInputStyle,
    MessageFlags
} = require('discord.js');
const automodProfile = require('./_automodProfile');
const automodSpam = require('./_automodSpam');
const automodLinks = require('./_automodLinks');
const automodMentions = require('./_automodMentions');
const { parseKeywords, getKeywordValidationError } = require('./_automodUtils');
const { readModlogConfig } = require('../../features/modlogConfig');
const { ok, fail } = require('../../ui');

const RULE_NAME = 'zekbot420 AutoMod Keywords';
const LEGACY_TIMEOUT_RULE_NAME = 'zekbot420 AutoMod Keyword Timeout';
const MODAL_ID = 'zekbot-automod-words';
const WORDS_INPUT_ID = 'words';
const TIMEOUT_INPUT_ID = 'timeout-minutes';
const ALERT_MODS_INPUT_ID = 'alert-mods';
const MAX_TIMEOUT_MINUTES = 28 * 24 * 60;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('automod')
        .setDescription('Manage this server\'s Discord AutoMod rules')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand((subcommand) =>
            subcommand
                .setName('words')
                .setDescription('Set words, timeouts, and mod alerts for AutoMod')
        )
        .addSubcommand(automodProfile.addSubcommand)
        .addSubcommand(automodSpam.addSubcommand)
        .addSubcommand(automodLinks.addSubcommand)
        .addSubcommand(automodMentions.addSubcommand),

    async execute(interaction) {
        if (!interaction.guild) return;

        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: 'Only server administrators can configure AutoMod words. <:smirk2:1498272372539785286>',
                flags: MessageFlags.Ephemeral,
            });
        }

        const botMember = interaction.guild.members.me;
        if (!botMember?.permissions.has(PermissionFlagsBits.ManageGuild)) {
            return interaction.reply({
                content: 'I need the `Manage Server` permission to update Discord AutoMod rules. <:smirk2:1498272372539785286>',
                flags: MessageFlags.Ephemeral,
            });
        }

        const subcommand = interaction.options.getSubcommand();
        if (subcommand === 'profile') return automodProfile.execute(interaction);
        if (subcommand === 'spam') return automodSpam.execute(interaction);
        if (subcommand === 'links') return automodLinks.execute(interaction);
        if (subcommand === 'mentions') return automodMentions.execute(interaction);

        if (!botMember.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return interaction.reply({
                content: 'I need the `Timeout Members` permission to create this AutoMod rule. <:smirk2:1498272372539785286>',
                flags: MessageFlags.Ephemeral,
            });
        }

        const modal = new ModalBuilder()
            .setCustomId(MODAL_ID)
            .setTitle('Set AutoMod words');

        const wordsInput = new TextInputBuilder()
            .setCustomId(WORDS_INPUT_ID)
            .setLabel('Words or phrases to block')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('oneword, anotherword, "or a full phrase works too"')
            .setRequired(true)
            .setMaxLength(4000);

        const timeoutInput = new TextInputBuilder()
            .setCustomId(TIMEOUT_INPUT_ID)
            .setLabel('Timeout length in minutes (1–40,320)')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('60')
            .setRequired(true)
            .setMaxLength(5);

        const alertModsInput = new TextInputBuilder()
            .setCustomId(ALERT_MODS_INPUT_ID)
            .setLabel('Alert mods in the modlog channel? (yes/no)')
            .setStyle(TextInputStyle.Short)
            .setValue('no')
            .setRequired(true)
            .setMaxLength(3);

        modal.addComponents(
            new ActionRowBuilder().addComponents(wordsInput),
            new ActionRowBuilder().addComponents(timeoutInput),
            new ActionRowBuilder().addComponents(alertModsInput)
        );
        await interaction.showModal(modal);

        let submission;
        try {
            submission = await interaction.awaitModalSubmit({
                time: 5 * 60 * 1000,
                filter: (modalInteraction) =>
                    modalInteraction.customId === MODAL_ID &&
                    modalInteraction.user.id === interaction.user.id,
            });
        } catch {
            return;
        }

        const keywords = parseKeywords(submission.fields.getTextInputValue(WORDS_INPUT_ID));
        const keywordError = getKeywordValidationError(keywords);
        if (keywordError) return submission.reply({ content: fail(keywordError), flags: MessageFlags.Ephemeral });

        const timeoutMinutes = Number(submission.fields.getTextInputValue(TIMEOUT_INPUT_ID).trim());
        if (!Number.isInteger(timeoutMinutes) || timeoutMinutes < 1 || timeoutMinutes > MAX_TIMEOUT_MINUTES) {
            return submission.reply({
                content: fail(`Enter a whole number of minutes from 1 to ${MAX_TIMEOUT_MINUTES.toLocaleString()}.`),
                flags: MessageFlags.Ephemeral,
            });
        }

        const alertModsAnswer = submission.fields.getTextInputValue(ALERT_MODS_INPUT_ID).trim().toLowerCase();
        if (!['yes', 'no'].includes(alertModsAnswer)) {
            return submission.reply({
                content: fail('For mod alerts, enter exactly `yes` or `no`.'),
                flags: MessageFlags.Ephemeral,
            });
        }

        let modlogChannel = null;
        if (alertModsAnswer === 'yes') {
            const modlogChannelId = (await readModlogConfig(interaction.guild.id)).channelId;
            modlogChannel = modlogChannelId
                ? await interaction.guild.channels.fetch(modlogChannelId).catch(() => null)
                : null;

            if (!modlogChannel?.isTextBased?.() || modlogChannel.isDMBased?.()) {
                return submission.reply({
                    content: fail('Mod alerts need a valid modlog channel. Set one first with `/setup modlog`, then run this command again.'),
                    flags: MessageFlags.Ephemeral,
                });
            }
        }

        await submission.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const rules = await interaction.guild.autoModerationRules.fetch();
            const existingRule = rules.find((rule) => rule.name === RULE_NAME);
            const legacyTimeoutRule = rules.find((rule) => rule.name === LEGACY_TIMEOUT_RULE_NAME);
            const reason = `AutoMod keywords updated by ${interaction.user.tag}`;
            const actions = [
                {
                    type: AutoModerationActionType.BlockMessage,
                    metadata: {
                        customMessage: 'Your message contains a word or phrase blocked by this server.',
                    },
                },
                {
                    type: AutoModerationActionType.Timeout,
                    metadata: { durationSeconds: timeoutMinutes * 60 },
                },
            ];

            if (modlogChannel) {
                actions.push({
                    type: AutoModerationActionType.SendAlertMessage,
                    metadata: { channel: modlogChannel },
                });
            }

            const ruleOptions = {
                eventType: AutoModerationRuleEventType.MessageSend,
                triggerMetadata: { keywordFilter: keywords },
                actions,
                enabled: true,
                reason,
            };

            if (existingRule) {
                await existingRule.edit(ruleOptions);
            } else {
                await interaction.guild.autoModerationRules.create({
                    name: RULE_NAME,
                    triggerType: AutoModerationRuleTriggerType.Keyword,
                    ...ruleOptions,
                });
            }

            // The earlier /automod words_timeout command used this separate bot-owned rule.
            // Remove it now that /automod words manages all AutoMod actions in one rule.
            if (legacyTimeoutRule) await legacyTimeoutRule.delete(reason);

            const alertMessage = modlogChannel
                ? ` Alerts will be sent to ${modlogChannel}.`
                : ' Mod alerts are disabled.';

            return submission.editReply(
                ok(`AutoMod will block matching messages and time members out for ${timeoutMinutes} minute${timeoutMinutes === 1 ? '' : 's'} (${keywords.length} word${keywords.length === 1 ? '' : 's'} or phrase${keywords.length === 1 ? '' : 's'}).${alertMessage}`)
            );
        } catch (error) {
            console.error('Failed to update AutoMod keyword rule:', error);
            return submission.editReply(
                'I could not update the AutoMod rule. Confirm that I have `Manage Server` and `Timeout Members` permissions. <:smirk2:1498272372539785286>'
            );
        }
    },

    // Exported for lightweight unit testing without Discord interactions.
    parseKeywords,
};
