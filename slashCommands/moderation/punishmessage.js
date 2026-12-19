const { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { KINDS, PLACEHOLDERS, store, punishmentEmbed } = require('../../punishmentMessages');
const { ok, fail } = require('../../ui');

const ACTION_CHOICES = Object.entries(KINDS).map(([value, { label }]) => ({ name: label, value }));
const actionOption = (opt) => opt.setName('action').setDescription('Which punishment').setRequired(true).addChoices(...ACTION_CHOICES);
const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
const placeholderHelp = Object.entries(PLACEHOLDERS).map(([key, text]) => `\`${key}\` ${text}`).join(' · ');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('punishmessage')
        .setDescription('Change what members are told when they\'re banned, kicked, timed out, warned or jailed')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sub) => sub.setName('set').setDescription('Use your own message')
            .addStringOption(actionOption)
            .addStringOption((opt) => opt.setName('message').setDescription('Placeholders: {user} {server} {moderator} {reason} {duration} {warns}').setRequired(true).setMaxLength(2000)))
        .addSubcommand((sub) => sub.setName('reset').setDescription('Go back to the default message').addStringOption(actionOption))
        .addSubcommand((sub) => sub.setName('toggle').setDescription('Turn the message on or off')
            .addStringOption(actionOption)
            .addBooleanOption((opt) => opt.setName('enabled').setDescription('Send the message?').setRequired(true)))
        .addSubcommand((sub) => sub.setName('preview').setDescription('See what the message looks like').addStringOption(actionOption))
        .addSubcommand((sub) => sub.setName('list').setDescription('See every punishment message')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const action = interaction.options.getString('action');
        const guildId = interaction.guild.id;

        if (sub === 'set') {
            const message = interaction.options.getString('message', true).replace(/\\n/g, '\n');
            await store.update(guildId, (data) => {
                data.messages[action] = message;
                data.disabled = data.disabled.filter((k) => k !== action);
            });
            const preview = await punishmentEmbed(action, { guild: interaction.guild, user: interaction.user, moderator: interaction.client.user, reason: 'Example reason', duration: '1 hour', warns: 3 }, null);
            return reply(interaction, { content: ok(`Saved the ${KINDS[action].label.toLowerCase()} message. Here's how it looks:`), embeds: preview ? [preview] : [] });
        }

        if (sub === 'reset') {
            await store.update(guildId, (data) => { delete data.messages[action]; });
            return reply(interaction, ok(`The ${KINDS[action].label.toLowerCase()} message is back to the default.`));
        }

        if (sub === 'toggle') {
            const enabled = interaction.options.getBoolean('enabled', true);
            await store.update(guildId, (data) => {
                data.disabled = data.disabled.filter((k) => k !== action);
                if (!enabled) data.disabled.push(action);
            });
            const where = action === 'jail' ? 'posted in the jail channel' : 'DMed to members';
            return reply(interaction, ok(`The ${KINDS[action].label.toLowerCase()} message ${enabled ? `will be ${where}` : `won't be ${where} anymore`}.`));
        }

        if (sub === 'preview') {
            const embed = await punishmentEmbed(action, { guild: interaction.guild, user: interaction.user, moderator: interaction.client.user, reason: 'Example reason', duration: '1 hour', warns: 3 }, null);
            if (!embed) {
                const config = await store.get(guildId);
                return reply(interaction, fail(config.disabled.includes(action) ? 'That message is turned off.' : 'That one uses the default message. Set your own with `/punishmessage set`.'));
            }
            return reply(interaction, { embeds: [embed] });
        }

        const config = await store.get(guildId);
        const embed = new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle('Punishment messages')
            .setDescription(Object.entries(KINDS).map(([kind, { label }]) => {
                const status = config.disabled.includes(kind) ? '🔕 Off' : config.messages[kind] ? '✏️ Custom' : 'Default';
                const text = config.messages[kind] ? `\n> ${config.messages[kind].slice(0, 200).replace(/\n/g, '\n> ')}` : '';
                return `**${label}** - ${status}${text}`;
            }).join('\n\n'))
            .addFields({ name: 'Placeholders', value: placeholderHelp })
            .setFooter({ text: 'Jail messages go in the jail channel; the rest are DMed.' });
        return reply(interaction, { embeds: [embed] });
    },
};
