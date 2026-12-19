const {
    ActionRowBuilder,
    ChannelType,
    EmbedBuilder,
    InteractionContextType,
    MessageFlags,
    ModalBuilder,
    PermissionFlagsBits,
    SlashCommandBuilder,
    TextInputBuilder,
    TextInputStyle,
} = require('discord.js');
const { store, DEFAULT_QUESTIONS, MAX_QUESTIONS } = require('../../appeals');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });

async function editQuestions(interaction) {
    const config = await store.get(interaction.guild.id);
    const modal = new ModalBuilder().setCustomId(`appeals-questions:${interaction.id}`).setTitle('Ban appeal questions');
    for (let i = 0; i < MAX_QUESTIONS; i++) {
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId(`q${i}`)
                .setLabel(`Question ${i + 1}${i === 0 ? '' : ' (leave empty to skip)'}`)
                .setStyle(TextInputStyle.Short)
                .setRequired(i === 0)
                .setMaxLength(100)
                .setValue(config.questions[i] ?? ''),
        ));
    }
    await interaction.showModal(modal);
    const submission = await interaction.awaitModalSubmit({ time: 10 * 60 * 1000, filter: (m) => m.customId === `appeals-questions:${interaction.id}` }).catch(() => null);
    if (!submission) return;
    const questions = Array.from({ length: MAX_QUESTIONS }, (_, i) => submission.fields.getTextInputValue(`q${i}`).trim()).filter(Boolean);
    await store.update(interaction.guild.id, (data) => { data.questions = questions.length ? questions : DEFAULT_QUESTIONS; });
    return submission.reply({ content: ok(`Saved. Appeals now ask:\n${questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}\n-# Questions longer than 45 characters get cut short in the form title, and show in full as the hint.`), flags: MessageFlags.Ephemeral });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('appeals')
        .setDescription('Let banned members appeal their ban')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addSubcommand((sub) => sub.setName('setup').setDescription('Turn on appeals and pick where they go')
            .addChannelOption((opt) => opt.setName('channel').setDescription('Where appeals are posted for moderators').setRequired(true).addChannelTypes(ChannelType.GuildText))
            .addRoleOption((opt) => opt.setName('ping').setDescription('Role to ping for new appeals'))
            .addIntegerOption((opt) => opt.setName('cooldown').setDescription('Days to wait after a denied appeal before appealing again (default: 7)').setMinValue(0).setMaxValue(365)))
        .addSubcommand((sub) => sub.setName('questions').setDescription('Change the questions banned members answer'))
        .addSubcommand((sub) => sub.setName('settings').setDescription('See how appeals are set up'))
        .addSubcommand((sub) => sub.setName('disable').setDescription('Stop taking appeals')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (sub === 'setup') {
            if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return reply(interaction, fail('You need `Manage Server` to set up appeals.'));
            const channel = interaction.options.getChannel('channel', true);
            if (!channel.permissionsFor(guild.members.me)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
                return reply(interaction, fail(`I need \`View Channel\`, \`Send Messages\` and \`Embed Links\` in ${channel}.`));
            }
            const role = interaction.options.getRole('ping');
            const cooldown = interaction.options.getInteger('cooldown');
            await store.update(guild.id, (data) => {
                data.channelId = channel.id;
                data.pingRoleId = role?.id ?? null;
                if (cooldown !== null) data.cooldownDays = cooldown;
            });
            return reply(interaction, ok(`Appeals are on. When someone is banned with \`/ban\`, their DM gets an **Appeal this ban** button, and appeals show up in ${channel} for anyone with \`Ban Members\` to accept or deny.`) +
                '\n-# Change the questions with `/appeals questions`. Bans from other bots or Discord itself don\'t get the button, since I can\'t message people after they\'re gone.');
        }

        if (sub === 'questions') return editQuestions(interaction);

        const config = await store.get(guild.id);
        if (sub === 'disable') {
            if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return reply(interaction, fail('You need `Manage Server` to turn off appeals.'));
            if (!config.channelId) return reply(interaction, fail('Appeals are already off.'));
            await store.update(guild.id, (data) => { data.channelId = null; });
            return reply(interaction, ok('Appeals are off. Buttons in old ban DMs stop working, and your questions are saved for next time.'));
        }

        const pending = Object.entries(config.pending);
        const embed = new EmbedBuilder()
            .setColor(config.channelId ? 0x57f287 : 0x99aab5)
            .setTitle('Ban appeals')
            .addFields(
                { name: 'Status', value: config.channelId ? `On, posting in <#${config.channelId}>` : 'Off', inline: true },
                { name: 'Ping', value: config.pingRoleId ? `<@&${config.pingRoleId}>` : 'Nobody', inline: true },
                { name: 'Wait after a denial', value: config.cooldownDays ? `${config.cooldownDays} day${config.cooldownDays === 1 ? '' : 's'}` : 'None', inline: true },
                { name: 'Questions', value: config.questions.map((q, i) => `${i + 1}. ${q}`).join('\n') },
                { name: `Waiting for a decision (${pending.length})`, value: pending.slice(0, 10).map(([id, p]) => `#${p.number} <@${id}> <t:${Math.floor(p.at / 1000)}:R>`).join('\n') || 'None' },
            );
        return reply(interaction, { embeds: [embed] });
    },
};
