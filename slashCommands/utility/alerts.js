const { ChannelType, EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, escapeMarkdown } = require('discord.js');
const alerts = require('../../alerts');
const { ok, fail } = require('../../ui');

const messageText = (interaction, name) => interaction.options.getString(name)?.replace(/\\n/g, '\n').trim() || undefined;
const TYPE_CHOICES = Object.entries(alerts.TYPES).map(([value, { label }]) => ({ name: label, value }));
const LINES_PER_EMBED = 13;
const roleLabel = (roleId, guildId) => (roleId === guildId ? '@everyone' : `<@&${roleId}>`);

async function add(interaction) {
    const channel = interaction.options.getChannel('channel', true);
    const role = interaction.options.getRole('role');
    const me = interaction.guild.members.me;

    if (!channel.permissionsFor(me)?.has(alerts.NEEDS)) {
        return fail(`I need the \`View Channel\`, \`Send Messages\` and \`Embed Links\` permissions in ${channel}.`);
    }
    const problem = alerts.pingProblem(channel, role, interaction.member);
    if (problem === 'member') return fail(`You need the \`Mention Everyone\` permission in ${channel} to have me ping that role.`);
    if (problem === 'bot') {
        return fail(`I can't ping that role. Give me \`Mention Everyone\` in ${channel}, or turn on "Allow anyone to @mention this role" in Server Settings > Roles.`);
    }

    const type = interaction.options.getString('type', true);
    const result = await alerts.addAlert({
        guildId: interaction.guild.id,
        type,
        channelId: channel.id,
        roleId: role?.id ?? null,
        creator: interaction.options.getString('creator', true),
        message: messageText(interaction, 'message'),
        showEmbed: interaction.options.getBoolean('embed') ?? undefined,
    });
    if (result.error) return fail(result.error);

    const ping = role ? ` and ping ${roleLabel(role.id, interaction.guild.id)}` : '';
    return ok(`${result.updated ? 'Updated the alert.' : 'Alert added.'} I'll post in ${channel}${ping} when **${escapeMarkdown(result.name)}** ${alerts.TYPES[type].when}.`)
        + (result.live && !result.updated ? '\n-# They\'re live right now, so the first alert will be for their next stream.' : '');
}

async function message(interaction) {
    const { alert, error } = await alerts.findAlert(interaction.guild.id, interaction.options.getString('creator', true));
    if (error) return fail(error);

    const reset = interaction.options.getBoolean('reset') ?? false;
    const text = messageText(interaction, 'text');
    const showEmbed = interaction.options.getBoolean('embed') ?? undefined;
    if (reset && text) return fail('Pick either new text or `reset`, not both.');

    const changed = reset || text !== undefined || showEmbed !== undefined;
    const current = changed
        ? await alerts.setAlertMessage(alert, { message: reset ? null : text, showEmbed: showEmbed ?? (reset ? true : undefined) })
        : alert;
    if (!current) return fail('That alert was just removed.');

    const preview = alerts.previewAlert(current, interaction.guild.name);
    const intro = changed ? ok('Saved. Alerts will look like this:') : `Alerts for **${escapeMarkdown(current.creator_name)}** look like this:`;
    return {
        content: `${intro}\n-# You can use ${alerts.PLACEHOLDERS}\n\n${preview.content}`.slice(0, 2000),
        embeds: preview.embeds,
        components: preview.components,
    };
}

async function remove(interaction) {
    const { alert, error } = await alerts.findAlert(interaction.guild.id, interaction.options.getString('creator', true));
    if (error) return fail(error);
    await alerts.removeAlert(alert);
    return ok(`Removed the ${alerts.TYPES[alert.platform].label} alert for **${escapeMarkdown(alert.creator_name)}**.`);
}

async function list(interaction) {
    const rows = await alerts.listAlerts(interaction.guild.id);
    if (!rows.length) return 'There aren\'t any alerts yet. Add one with `/alerts add`.';
    const lines = rows.map((row) => `[${escapeMarkdown(row.creator_name.slice(0, 40))}](${alerts.TYPES[row.platform].url(row)}) (${alerts.TYPES[row.platform].label}) in <#${row.channel_id}>`
        + (row.role_id ? `, pings ${roleLabel(row.role_id, row.guild_id)}` : ''));
    const embeds = [lines.slice(0, LINES_PER_EMBED), lines.slice(LINES_PER_EMBED)]
        .filter((part) => part.length)
        .map((part) => new EmbedBuilder().setColor(0x5865f2).setDescription(part.join('\n')));
    embeds[0].setTitle(`Alerts (${rows.length}/${alerts.MAX_ALERTS})`);
    return { embeds };
}

const ACTIONS = { add, message, remove, list };

module.exports = {
    data: new SlashCommandBuilder()
        .setName('alerts')
        .setDescription('Post in a channel when a creator goes live, or posts a YouTube video or SoundCloud track')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sub) => sub.setName('add').setDescription('Add an alert, or change the channel and role of one you have')
            .addStringOption((opt) => opt.setName('type').setDescription('What to post about').setRequired(true).addChoices(...TYPE_CHOICES))
            .addStringOption((opt) => opt.setName('creator').setDescription('Twitch username, YouTube @handle, SoundCloud name, or a link').setRequired(true).setMaxLength(100))
            .addChannelOption((opt) => opt.setName('channel').setDescription('Where to post').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
            .addRoleOption((opt) => opt.setName('role').setDescription('A role to ping (default: nobody)'))
            .addStringOption((opt) => opt.setName('message').setDescription(`What to say. ${alerts.PLACEHOLDERS}`).setMaxLength(alerts.MAX_MESSAGE_LENGTH))
            .addBooleanOption((opt) => opt.setName('embed').setDescription('Show the title and preview picture (default: yes)')))
        .addSubcommand((sub) => sub.setName('message').setDescription('Change or preview what an alert says')
            .addStringOption((opt) => opt.setName('creator').setDescription('The creator whose alert to change').setRequired(true).setMaxLength(100).setAutocomplete(true))
            .addStringOption((opt) => opt.setName('text').setDescription(`What to say. ${alerts.PLACEHOLDERS}`).setMaxLength(alerts.MAX_MESSAGE_LENGTH))
            .addBooleanOption((opt) => opt.setName('embed').setDescription('Show the title and preview picture'))
            .addBooleanOption((opt) => opt.setName('reset').setDescription('Go back to the default message')))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Remove an alert')
            .addStringOption((opt) => opt.setName('creator').setDescription('The creator to stop posting about').setRequired(true).setMaxLength(100).setAutocomplete(true)))
        .addSubcommand((sub) => sub.setName('list').setDescription('See every alert in this server')),

    async autocomplete(interaction) {
        const typed = interaction.options.getFocused().toLowerCase();
        const rows = await alerts.listAlerts(interaction.guild.id);
        return interaction.respond(rows
            .filter((row) => row.creator_name.toLowerCase().includes(typed) || row.creator_login.includes(typed))
            .slice(0, 25)
            .map((row) => ({ name: `${row.creator_name} (${alerts.TYPES[row.platform].label})`.slice(0, 100), value: `alert:${row.id}` })));
    },

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        let result;
        try {
            result = await ACTIONS[interaction.options.getSubcommand()](interaction);
        } catch (error) {
            if (!alerts.isSetupError(error)) throw error;
            result = fail(error.message);
        }
        return interaction.editReply({ ...(typeof result === 'string' ? { content: result } : result), allowedMentions: { parse: [] } });
    },
};
