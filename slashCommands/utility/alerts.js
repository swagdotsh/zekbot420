const { ChannelType, EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, escapeMarkdown } = require('discord.js');
const alerts = require('../../alerts');
const { TwitchError } = require('../../social/twitch');
const { ok, fail } = require('../../ui');

const roleLabel = (roleId, guildId) => (roleId === guildId ? '@everyone' : `<@&${roleId}>`);

async function add(interaction) {
    const channel = interaction.options.getChannel('channel', true);
    const role = interaction.options.getRole('role');
    const me = interaction.guild.members.me;

    if (!channel.permissionsFor(me)?.has(alerts.NEEDS)) {
        return fail(`I need the \`View Channel\`, \`Send Messages\` and \`Embed Links\` permissions in ${channel}.`);
    }
    if (role && !role.mentionable) {
        if (!channel.permissionsFor(interaction.member)?.has(PermissionFlagsBits.MentionEveryone)) {
            return fail(`You need the \`Mention Everyone\` permission in ${channel} to have me ping that role.`);
        }
        if (!channel.permissionsFor(me).has(PermissionFlagsBits.MentionEveryone)) {
            return fail(`I can't ping that role. Give me \`Mention Everyone\` in ${channel}, or turn on "Allow anyone to @mention this role" in Server Settings > Roles.`);
        }
    }

    const result = await alerts.addTwitchAlert({
        guildId: interaction.guild.id,
        channelId: channel.id,
        roleId: role?.id ?? null,
        creator: interaction.options.getString('streamer', true),
    });
    if (result.error) return fail(result.error);

    const ping = role ? ` and ping ${roleLabel(role.id, interaction.guild.id)}` : '';
    return ok(`${result.updated ? 'Updated the alert.' : 'Alert added.'} I'll post in ${channel}${ping} when **${escapeMarkdown(result.name)}** goes live on Twitch.`)
        + (result.live && !result.updated ? '\n-# They\'re live right now, so the first alert will be for their next stream.' : '');
}

async function remove(interaction) {
    const removed = await alerts.removeAlert(interaction.guild.id, interaction.options.getString('streamer', true));
    return removed
        ? ok(`Removed the alert for **${escapeMarkdown(removed.creator_name)}**.`)
        : fail('There\'s no alert for that streamer. See them all with `/alerts list`.');
}

async function list(interaction) {
    const rows = await alerts.listAlerts(interaction.guild.id);
    if (!rows.length) return 'There aren\'t any alerts yet. Add one with `/alerts add`.';
    const lines = rows.map((row) => `[${escapeMarkdown(row.creator_name)}](https://twitch.tv/${row.creator_login}) in <#${row.channel_id}>`
        + (row.role_id ? `, pings ${roleLabel(row.role_id, row.guild_id)}` : ''));
    return {
        embeds: [new EmbedBuilder()
            .setColor(0x9146ff)
            .setTitle(`Twitch alerts (${rows.length}/${alerts.MAX_ALERTS})`)
            .setDescription(lines.join('\n'))],
    };
}

const ACTIONS = { add, remove, list };

module.exports = {
    data: new SlashCommandBuilder()
        .setName('alerts')
        .setDescription('Post in a channel when a Twitch streamer goes live')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sub) => sub.setName('add').setDescription('Add an alert, or change the channel and role of one you have')
            .addStringOption((opt) => opt.setName('streamer').setDescription('Twitch username or channel link').setRequired(true).setMaxLength(100))
            .addChannelOption((opt) => opt.setName('channel').setDescription('Where to post').setRequired(true).addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
            .addRoleOption((opt) => opt.setName('role').setDescription('A role to ping (default: nobody)')))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Remove an alert')
            .addStringOption((opt) => opt.setName('streamer').setDescription('The streamer to stop posting about').setRequired(true).setMaxLength(100).setAutocomplete(true)))
        .addSubcommand((sub) => sub.setName('list').setDescription('See every alert in this server')),

    async autocomplete(interaction) {
        const typed = interaction.options.getFocused().toLowerCase();
        const rows = await alerts.listAlerts(interaction.guild.id);
        return interaction.respond(rows
            .filter((row) => row.creator_name.toLowerCase().includes(typed) || row.creator_login.includes(typed))
            .slice(0, 25)
            .map((row) => ({ name: row.creator_name, value: row.creator_login })));
    },

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        let result;
        try {
            result = await ACTIONS[interaction.options.getSubcommand()](interaction);
        } catch (error) {
            if (!(error instanceof TwitchError)) throw error;
            result = fail(error.message);
        }
        return interaction.editReply({ ...(typeof result === 'string' ? { content: result } : result), allowedMentions: { parse: [] } });
    },
};
