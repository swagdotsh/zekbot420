const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    EmbedBuilder,
    MessageFlags,
    ModalBuilder,
    PermissionFlagsBits,
    TextInputBuilder,
    TextInputStyle,
} = require('discord.js');
const { createGuildStore } = require('./guildDataStore');
const { fail, ok } = require('./ui');

const DEFAULT_QUESTIONS = ['Why were you banned?', 'Why should we unban you?'];
const MAX_QUESTIONS = 4;
const DAY_MS = 24 * 60 * 60 * 1000;

const store = createGuildStore('appeals.json', () => ({
    channelId: null,
    questions: DEFAULT_QUESTIONS,
    cooldownDays: 7,
    pingRoleId: null,
    count: 0,
    pending: {},
    denied: {},
}));

function appealButtonRow(guildId) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`appeal:open:${guildId}`).setLabel('Appeal this ban').setEmoji('📨').setStyle(ButtonStyle.Primary),
    );
}

async function appealComponents(guild) {
    const config = await store.get(guild.id).catch(() => null);
    return config?.channelId ? [appealButtonRow(guild.id)] : [];
}

function decisionRow(guildId, userId, disabled = false) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`appeal:accept:${guildId}:${userId}`).setLabel('Unban').setEmoji('✅').setStyle(ButtonStyle.Success).setDisabled(disabled),
        new ButtonBuilder().setCustomId(`appeal:deny:${guildId}:${userId}`).setLabel('Deny').setEmoji('⛔').setStyle(ButtonStyle.Danger).setDisabled(disabled),
    );
}

function questionsModal(guildId, questions) {
    const modal = new ModalBuilder().setCustomId(`appeal:submit:${guildId}`).setTitle('Ban appeal');
    questions.slice(0, MAX_QUESTIONS).forEach((question, i) => {
        modal.addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId(`q${i}`)
                .setLabel(question.slice(0, 45))
                .setPlaceholder(question.length > 45 ? question.slice(0, 100) : '')
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true)
                .setMaxLength(1000),
        ));
    });
    return modal;
}

function resultModal(action, guildId, userId) {
    return new ModalBuilder()
        .setCustomId(`appeal:decide:${action}:${guildId}:${userId}`)
        .setTitle(action === 'accept' ? 'Unban them' : 'Deny the appeal')
        .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId('note')
                .setLabel('Message to send them (optional)')
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(false)
                .setMaxLength(1000),
        ));
}

const ephemeral = (interaction, content) => interaction.reply({ content, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });

async function openAppeal(interaction, guildId) {
    const guild = interaction.client.guilds.cache.get(guildId);
    if (!guild) return ephemeral(interaction, fail('I\'m not in that server anymore, so I can\'t send your appeal.'));
    const config = await store.get(guildId);
    if (!config.channelId) return ephemeral(interaction, fail(`**${guild.name}** isn't taking ban appeals right now.`));

    const ban = await guild.bans.fetch(interaction.user.id).catch(() => null);
    if (!ban) return ephemeral(interaction, fail(`You aren't banned from **${guild.name}**.`));
    if (config.pending[interaction.user.id]) return ephemeral(interaction, fail('Your appeal is already waiting for the moderators.'));

    const deniedAt = config.denied[interaction.user.id];
    if (deniedAt && config.cooldownDays && Date.now() - deniedAt < config.cooldownDays * DAY_MS) {
        return ephemeral(interaction, fail(`Your last appeal was denied. You can appeal again <t:${Math.floor((deniedAt + config.cooldownDays * DAY_MS) / 1000)}:R>.`));
    }
    return interaction.showModal(questionsModal(guildId, config.questions));
}

async function submitAppeal(interaction, guildId) {
    const guild = interaction.client.guilds.cache.get(guildId);
    const config = guild ? await store.get(guildId) : null;
    const channel = config?.channelId ? guild.channels.cache.get(config.channelId) : null;
    if (!channel?.isTextBased()) return ephemeral(interaction, fail('That server isn\'t taking ban appeals right now.'));

    const user = interaction.user;
    if (config.pending[user.id]) return ephemeral(interaction, fail('Your appeal is already waiting for the moderators.'));
    const ban = await guild.bans.fetch(user.id).catch(() => null);
    if (!ban) return ephemeral(interaction, fail(`You aren't banned from **${guild.name}**.`));

    const saved = await store.update(guildId, (data) => { data.count += 1; });
    const number = saved.count;
    const answers = config.questions.slice(0, MAX_QUESTIONS).map((question, i) => ({
        name: question.slice(0, 256),
        value: interaction.fields.getTextInputValue(`q${i}`).slice(0, 1024) || '-',
    }));

    const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setAuthor({ name: `${user.tag ?? user.username} (${user.id})`, iconURL: user.displayAvatarURL() })
        .setTitle(`Ban appeal #${number}`)
        .addFields(
            { name: 'Ban reason', value: (ban.reason ?? 'No reason given').slice(0, 1024) },
            { name: 'Account created', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
            { name: 'Past denied appeals', value: config.denied[user.id] ? `Last one <t:${Math.floor(config.denied[user.id] / 1000)}:R>` : 'None', inline: true },
            ...answers,
        )
        .setTimestamp();

    const message = await channel.send({
        content: config.pingRoleId ? `<@&${config.pingRoleId}>` : undefined,
        embeds: [embed],
        components: [decisionRow(guildId, user.id)],
        allowedMentions: { roles: config.pingRoleId ? [config.pingRoleId] : [] },
    }).catch(() => null);
    if (!message) return ephemeral(interaction, fail('I couldn\'t deliver your appeal. Try again later.'));

    await store.update(guildId, (data) => { data.pending[user.id] = { messageId: message.id, at: Date.now(), number }; });
    return ephemeral(interaction, ok(`Your appeal was sent to the **${guild.name}** moderators. I'll message you when they decide.`));
}

async function startDecision(interaction, action, guildId, userId) {
    if (!interaction.inGuild() || interaction.guildId !== guildId) return ephemeral(interaction, fail('That button only works in its server.'));
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers)) return ephemeral(interaction, fail('You need the `Ban Members` permission to decide appeals.'));
    return interaction.showModal(resultModal(action, guildId, userId));
}

async function inviteFor(guild) {
    const me = guild.members.me;
    const channel = [guild.rulesChannel, guild.systemChannel, ...guild.channels.cache.filter((c) => c.type === ChannelType.GuildText).sort((a, b) => a.rawPosition - b.rawPosition).values()]
        .find((c) => c && c.permissionsFor(me)?.has(PermissionFlagsBits.CreateInstantInvite));
    if (!channel) return null;
    const invite = await channel.createInvite({ maxAge: 7 * 24 * 60 * 60, maxUses: 1, unique: true, reason: 'Ban appeal accepted' }).catch(() => null);
    return invite?.url ?? null;
}

async function finishDecision(interaction, action, guildId, userId) {
    const guild = interaction.guild;
    const note = interaction.fields.getTextInputValue('note')?.trim() || null;
    const moderator = interaction.user;
    const user = await interaction.client.users.fetch(userId).catch(() => null);

    if (action === 'accept') {
        if (!guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) return ephemeral(interaction, fail('I need the `Ban Members` permission to unban them.'));
        const removed = await guild.members.unban(userId, `Ban appeal accepted by ${moderator.tag}${note ? `: ${note}` : ''}`).then(() => true).catch((error) => (error?.code === 10026 ? 'not-banned' : false));
        if (removed === false) return ephemeral(interaction, fail('I couldn\'t unban them.'));
    }

    await store.update(guildId, (data) => {
        delete data.pending[userId];
        if (action === 'deny') data.denied[userId] = Date.now();
        else delete data.denied[userId];
    });

    const accepted = action === 'accept';
    const original = interaction.message?.embeds?.[0];
    if (original && interaction.message.editable) {
        const embed = EmbedBuilder.from(original)
            .setColor(accepted ? 0x57f287 : 0xed4245)
            .addFields({ name: accepted ? 'Unbanned' : 'Denied', value: `By ${moderator}${note ? `\n${note.slice(0, 1000)}` : ''}` });
        await interaction.message.edit({ embeds: [embed], components: [decisionRow(guildId, userId, true)] }).catch(() => {});
    }

    let delivered = false;
    if (user) {
        const invite = accepted ? await inviteFor(guild) : null;
        const lines = [
            accepted ? `✅ Your ban appeal for **${guild.name}** was accepted and you've been unbanned.` : `⛔ Your ban appeal for **${guild.name}** was denied.`,
            note ? `**Message from the moderators:** ${note}` : null,
            invite ? `Come back with this invite: ${invite}` : null,
        ].filter(Boolean);
        delivered = await user.send({ content: lines.join('\n') }).then(() => true).catch(() => false);
    }

    return ephemeral(interaction, ok(`${accepted ? 'Unbanned' : 'Denied the appeal from'} **${user?.username ?? userId}**.${delivered ? '' : ' I couldn\'t message them about it.'}`));
}

async function handleAppealInteraction(interaction) {
    const id = interaction.customId;
    if (typeof id !== 'string' || !id.startsWith('appeal:')) return false;
    const [, action, ...rest] = id.split(':');

    if (interaction.isButton()) {
        if (action === 'open') await openAppeal(interaction, rest[0]);
        else if (action === 'accept' || action === 'deny') await startDecision(interaction, action, rest[0], rest[1]);
        else return false;
        return true;
    }
    if (interaction.isModalSubmit()) {
        if (action === 'submit') await submitAppeal(interaction, rest[0]);
        else if (action === 'decide') await finishDecision(interaction, rest[0], rest[1], rest[2]);
        else return false;
        return true;
    }
    return false;
}

async function forgetPending(guild, userId) {
    const config = await store.get(guild.id).catch(() => null);
    if (!config?.pending[userId]) return;
    await store.update(guild.id, (data) => { delete data.pending[userId]; });
}

module.exports = { store, DEFAULT_QUESTIONS, MAX_QUESTIONS, appealComponents, handleAppealInteraction, forgetPending };
