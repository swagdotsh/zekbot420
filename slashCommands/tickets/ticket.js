const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    InteractionContextType,
    ChannelType,
    MessageFlags,
} = require('discord.js');
const {
    setupTickets,
    deleteTicketConfig,
    postPanel,
    getOpenTicketByChannel,
    getTicketConfig,
    isStaff,
    claimTicket,
    closeTicket,
    setTicketAccess,
    updateTicketSettings,
} = require('../../ticketHandler');
const { ok, fail } = require('../../ui');

const SMIRK = '<:smirk2:1498272372539785286>';
const ephemeral = MessageFlags.Ephemeral;

const FORMAT_NAMES = { html: 'HTML page', txt: 'Text file (.txt)', both: 'HTML page and text file', none: 'Off' };

async function configure(interaction) {
    const config = await getTicketConfig(interaction.guildId);
    if (!config) return interaction.reply({ content: `Tickets aren't set up yet. Run \`/ticket setup\` first. ${SMIRK}`, flags: ephemeral });

    const options = interaction.options;
    const transcriptFormat = options.getString('transcript');
    const dmTranscript = options.getBoolean('dm-transcript');
    const maxOpenPerUser = options.getInteger('max-open');
    const logChannel = options.getChannel('log-channel');
    const addRole = options.getRole('add-support-role');
    const removeRole = options.getRole('remove-support-role');
    const changed = [transcriptFormat, dmTranscript, maxOpenPerUser, logChannel, addRole, removeRole].some((v) => v !== null);

    let roles = config.supportRoleIds;
    if (addRole) {
        if (addRole.id === interaction.guild.roles.everyone.id || addRole.managed) {
            return interaction.reply({ content: `${addRole} can't be a support role. ${SMIRK}`, flags: ephemeral, allowedMentions: { parse: [] } });
        }
        if (!roles.includes(addRole.id)) roles = [...roles, addRole.id];
    }
    if (removeRole) roles = roles.filter((id) => id !== removeRole.id);
    if (!roles.length) return interaction.reply({ content: `Tickets need at least one support role. ${SMIRK}`, flags: ephemeral });
    if (roles.length > 10) return interaction.reply({ content: `You can have up to 10 support roles. ${SMIRK}`, flags: ephemeral });

    if (logChannel) {
        const perms = logChannel.permissionsFor(interaction.guild.members.me);
        if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles])) {
            return interaction.reply({ content: `I need **Send Messages** and **Attach Files** in ${logChannel}. ${SMIRK}`, flags: ephemeral });
        }
    }

    const next = changed
        ? await updateTicketSettings(interaction.guild, {
            supportRoleIds: addRole || removeRole ? roles : undefined,
            logChannelId: logChannel?.id,
            maxOpenPerUser: maxOpenPerUser ?? undefined,
            transcriptFormat: transcriptFormat ?? undefined,
            dmTranscript: dmTranscript ?? undefined,
        })
        : config;

    const lines = [
        `**Transcripts:** ${FORMAT_NAMES[next.transcript_format ?? 'html']}`,
        `**Copy to the opener:** ${next.dm_transcript === false ? 'No' : 'Yes'}`,
        `**Open tickets per member:** ${next.max_open_per_user}`,
        `**Log channel:** ${next.log_channel_id ? `<#${next.log_channel_id}>` : 'None'}`,
        `**Support roles:** ${next.supportRoleIds.map((id) => `<@&${id}>`).join(', ') || 'None'}`,
    ];
    return interaction.reply({
        content: `${changed ? '✅ Ticket settings saved.' : '🎫 Ticket settings'}\n${lines.join('\n')}`,
        flags: ephemeral,
        allowedMentions: { parse: [] },
    });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Support tickets')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addSubcommand((sub) =>
            sub
                .setName('setup')
                .setDescription('Set up tickets (Manage Server)')
                .addRoleOption((opt) => opt.setName('support-role').setDescription('Role that handles tickets').setRequired(true))
                .addRoleOption((opt) => opt.setName('support-role-2').setDescription('Another role that handles tickets'))
                .addChannelOption((opt) =>
                    opt.setName('category').setDescription('Category for ticket channels (created if left out)').addChannelTypes(ChannelType.GuildCategory)
                )
                .addChannelOption((opt) =>
                    opt.setName('log-channel').setDescription('Where transcripts go (created if left out)').addChannelTypes(ChannelType.GuildText)
                )
        )
        .addSubcommand((sub) =>
            sub
                .setName('panel')
                .setDescription('Post the "Open a ticket" button (Manage Server)')
                .addChannelOption((opt) =>
                    opt.setName('channel').setDescription('Channel to post in (defaults to this one)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                )
        )
        .addSubcommand((sub) =>
            sub
                .setName('config')
                .setDescription('Change ticket settings, or see them with no options (Manage Server)')
                .addStringOption((opt) => opt.setName('transcript').setDescription('How closed tickets are saved to the log channel').addChoices(
                    { name: 'HTML page (looks like Discord)', value: 'html' },
                    { name: 'Text file (.txt)', value: 'txt' },
                    { name: 'Both', value: 'both' },
                    { name: 'Don\'t save transcripts', value: 'none' },
                ))
                .addBooleanOption((opt) => opt.setName('dm-transcript').setDescription('Send the person who opened the ticket a copy when it closes'))
                .addIntegerOption((opt) => opt.setName('max-open').setDescription('How many open tickets each member can have').setMinValue(1).setMaxValue(10))
                .addChannelOption((opt) => opt.setName('log-channel').setDescription('Where transcripts and ticket logs go').addChannelTypes(ChannelType.GuildText))
                .addRoleOption((opt) => opt.setName('add-support-role').setDescription('Let another role see and handle tickets'))
                .addRoleOption((opt) => opt.setName('remove-support-role').setDescription('Stop a role from handling tickets'))
        )
        .addSubcommand((sub) => sub.setName('disable').setDescription('Turn tickets off (Manage Server)'))
        .addSubcommand((sub) =>
            sub.setName('add').setDescription('Add someone to this ticket').addUserOption((opt) => opt.setName('user').setDescription('Who to add').setRequired(true))
        )
        .addSubcommand((sub) =>
            sub.setName('remove').setDescription('Remove someone from this ticket').addUserOption((opt) => opt.setName('user').setDescription('Who to remove').setRequired(true))
        )
        .addSubcommand((sub) =>
            sub.setName('rename').setDescription('Rename this ticket').addStringOption((opt) => opt.setName('name').setDescription('New channel name').setRequired(true).setMaxLength(90))
        )
        .addSubcommand((sub) => sub.setName('claim').setDescription('Claim this ticket'))
        .addSubcommand((sub) =>
            sub.setName('close').setDescription('Close this ticket').addStringOption((opt) => opt.setName('reason').setDescription('Why it was closed').setMaxLength(1000))
        ),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();

        try {
            if (['setup', 'panel', 'disable', 'config'].includes(sub)) {
                if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) {
                    return interaction.reply({ content: `You need the **Manage Server** permission for that. ${SMIRK}`, flags: ephemeral });
                }

                if (sub === 'config') return configure(interaction);

                if (sub === 'disable') {
                    const removed = await deleteTicketConfig(interaction.guildId);
                    return interaction.reply({
                        content: removed ? 'Tickets are turned off. Open tickets stay until they are closed.' : 'Tickets were not set up on this server.',
                        flags: ephemeral,
                    });
                }

                if (sub === 'panel') {
                    const channel = interaction.options.getChannel('channel') ?? interaction.channel;
                    const result = await postPanel(channel);
                    return interaction.reply({ content: result.error ? fail(result.error) : `Posted the ticket panel in ${channel}.`, flags: ephemeral });
                }

                await interaction.deferReply({ flags: ephemeral });
                const roleIds = ['support-role', 'support-role-2'].map(name => interaction.options.getRole(name)?.id).filter(Boolean);
                const result = await setupTickets(interaction.guild, {
                    categoryId: interaction.options.getChannel('category')?.id ?? null,
                    logChannelId: interaction.options.getChannel('log-channel')?.id ?? null,
                    supportRoleIds: roleIds,
                    setupBy: interaction.user.tag,
                });
                if (result.error) return interaction.editReply(fail(result.error));

                return interaction.editReply(
                    `✅ Tickets are set up!\n` +
                    `**Category:** ${result.category.name}${result.createdCategory ? ' (created)' : ''}\n` +
                    `**Transcripts:** ${result.logChannel}${result.createdLog ? ' (created)' : ''}\n` +
                    `**Support roles:** ${result.roles.map(role => role.toString()).join(', ')}\n` +
                    `-# Now post the button with \`/ticket panel\`.`
                );
            }

            const ticket = await getOpenTicketByChannel(interaction.channelId);
            if (!ticket) return interaction.reply({ content: `Use this inside an open ticket channel. ${SMIRK}`, flags: ephemeral });

            const config = await getTicketConfig(interaction.guildId);
            const staff = config ? isStaff(interaction.member, config) : false;

            if (sub === 'close') {
                if (interaction.user.id !== ticket.opener_id && !staff) {
                    return interaction.reply({ content: fail('Only the person who opened this ticket or staff can close it.'), flags: ephemeral });
                }
                await interaction.deferReply({ flags: ephemeral });
                const result = await closeTicket(interaction.client, ticket, interaction.user, interaction.options.getString('reason')?.trim());
                return interaction.editReply(result.error ? fail(result.error) : 'Ticket closed.').catch(() => {});
            }

            if (!staff) return interaction.reply({ content: `Only staff can do that. ${SMIRK}`, flags: ephemeral });

            if (sub === 'claim') {
                const result = await claimTicket(interaction.guild, ticket, interaction.member);
                if (result.error) return interaction.reply({ content: fail(result.error), flags: ephemeral });
                return interaction.reply({ content: `🙋 **${interaction.member.displayName}** claimed this ticket.`, allowedMentions: { parse: [] } });
            }

            if (sub === 'rename') {
                const name = interaction.options.getString('name').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-_]/g, '');
                if (!name) return interaction.reply({ content: fail('That name has no usable characters.'), flags: ephemeral });
                await interaction.deferReply();
                await interaction.channel.setName(name, `Renamed by ${interaction.user.tag}`);
                return interaction.editReply(ok(`Renamed this ticket to **${name}**.`));
            }

            const user = interaction.options.getUser('user');
            const result = await setTicketAccess(interaction.channel, ticket, user, sub === 'add');
            if (result.error) return interaction.reply({ content: fail(result.error), flags: ephemeral });
            return interaction.reply(sub === 'add' ? `Added ${user} to this ticket.` : `Removed **${user.tag}** from this ticket.`);
        } catch (err) {
            console.error(`/ticket ${sub} failed:`, err);
            const payload = { content: `Something went wrong. ${SMIRK}`, flags: ephemeral };
            if (interaction.deferred || interaction.replied) return interaction.editReply(payload).catch(() => {});
            return interaction.reply(payload).catch(() => {});
        }
    },
};
