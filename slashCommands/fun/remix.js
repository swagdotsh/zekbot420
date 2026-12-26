const { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const remix = require('../../remix');
const { ok, fail } = require('../../ui');

const reply = (interaction, content) => interaction.reply({ content, flags: MessageFlags.Ephemeral });
const mentions = (ids) => ids.map((id) => `<#${id}>`).join(' ');

async function study(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral, loadingText: 'Reading past messages...' });
    const result = await remix.study(interaction.guild, {
        channel: interaction.options.getChannel('channel'),
        limit: interaction.options.getInteger('messages') ?? remix.STUDY.default,
    });
    if (result.error) return interaction.editReply(fail(result.error));
    if (result.stopped) return interaction.editReply(fail('I stopped reading, because remix was turned off or told to forget.'));

    const n = (value) => value.toLocaleString('en-US');
    const notes = [];
    if (result.failed) notes.push(`I couldn't read ${result.failed === 1 ? 'one channel' : `${result.failed} channels`}.`);
    if (result.total < remix.MIN_MESSAGES) notes.push(`I start talking at ${remix.MIN_MESSAGES}.`);
    if (result.total >= remix.MAX_MESSAGES) notes.push('That\'s the most I can keep.');
    const summary = `I read ${n(result.scanned)} past message${result.scanned === 1 ? '' : 's'} and learned ${n(result.learned)} new one${result.learned === 1 ? '' : 's'}. I know ${n(result.total)} now.`;
    return interaction.editReply((result.learned ? ok(summary) : fail(summary)) + (notes.length ? `\n-# ${notes.join(' ')}` : ''));
}

async function status(interaction) {
    const config = await remix.store.get(interaction.guild.id);
    const count = config.enabled ? await remix.countMessages(interaction.guild.id) : 0;
    const talks = [
        config.replyChance ? `Replies to ${config.replyChance}% of messages` : null,
        config.replyToReplies ? 'Always answers when you mention it or reply to it' : null,
        config.everyMinutes ? `Posts about every ${config.everyMinutes} minutes` : null,
    ].filter(Boolean);
    const embed = new EmbedBuilder()
        .setColor(0x9b59b6)
        .setTitle('🌀 Remix')
        .setDescription(config.enabled
            ? 'I learn from messages here and mix them into made-up ones. Deleting a message makes me forget it too.'
            : 'Remix is off, so I\'m not learning from anything. A moderator can turn it on with `/setup remix`.')
        .setFooter({ text: 'Don\'t want your messages used? Run /remix optout.' });
    if (config.enabled) {
        const needed = count < remix.MIN_MESSAGES ? `\nI start talking at ${remix.MIN_MESSAGES}` : '';
        embed.addFields(
            { name: 'Talks in', value: mentions(config.talkChannels) || 'Nowhere', inline: true },
            { name: 'Messages learned', value: `${count.toLocaleString('en-US')} / ${remix.MAX_MESSAGES.toLocaleString('en-US')}${needed}`, inline: true },
            { name: 'You', value: config.optedOut.includes(interaction.user.id) ? 'Opted out' : 'Not opted out', inline: true },
            { name: 'When it talks', value: talks.join('\n') || 'Never' },
            { name: 'Learns from', value: config.channels.length ? mentions(config.channels) : 'The channels it talks in, and every channel @everyone can see except age-restricted ones' },
        );
    }
    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('remix')
        .setDescription('The bot chatting with made-up messages it learned from this server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addSubcommand((sub) => sub.setName('status').setDescription('See if remix is on, where it talks and what it learns from'))
        .addSubcommand((sub) => sub.setName('study').setDescription('Learn from messages already sent here (needs Manage Server)')
            .addChannelOption((opt) => opt.setName('channel').setDescription('Only read this channel (default: every channel it learns from)').addChannelTypes(...remix.TALK_CHANNEL_TYPES))
            .addIntegerOption((opt) => opt.setName('messages').setDescription(`How many to learn, up to ${remix.STUDY.max} (default: ${remix.STUDY.default})`).setMinValue(50).setMaxValue(remix.STUDY.max)))
        .addSubcommand((sub) => sub.setName('optout').setDescription('Stop remix learning from you and forget your messages here'))
        .addSubcommand((sub) => sub.setName('optin').setDescription('Let remix learn from your messages here again'))
        .addSubcommand((sub) => sub.setName('forget').setDescription('Forget everything remix learned here (needs Manage Server)')),

    async execute(interaction) {
        const guildId = interaction.guild.id;
        const sub = interaction.options.getSubcommand();
        if (sub === 'status') return status(interaction);

        if (['study', 'forget'].includes(sub) && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
            return reply(interaction, fail('You need the `Manage Server` permission to use this.'));
        }
        if (sub === 'study') return study(interaction);

        if (sub === 'forget') {
            const count = await remix.countMessages(guildId);
            if (!count) return reply(interaction, fail('I haven\'t learned anything here yet.'));
            await remix.clearCorpus(guildId);
            return reply(interaction, ok(`Forgot ${count === 1 ? 'the 1 message' : `all ${count.toLocaleString('en-US')} messages`} I learned here.`));
        }

        const optingOut = sub === 'optout';
        const { already, removed } = await remix.setOptOut(guildId, interaction.user.id, optingOut);
        if (already) return reply(interaction, fail(optingOut ? 'You\'ve already opted out here.' : 'You haven\'t opted out here.'));
        return reply(interaction, ok(optingOut
            ? `I won't learn from your messages here anymore${removed ? `, and I forgot the ${removed === 1 ? 'one' : removed.toLocaleString('en-US')} I had` : ''}.`
            : 'I can learn from your new messages here again when remix is on.'));
    },
};
