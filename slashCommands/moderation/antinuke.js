const { ChannelType, EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { store, LIMITS, PUNISHMENTS } = require('../../antinuke');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
const MAX_TRUSTED = 25;
const FEATURES = {
    botAdd: 'Kick bots added by people who aren\'t trusted',
    dangerousPerms: 'Undo staff permissions or staff roles handed out by people who aren\'t trusted',
    prune: 'Punish anyone who prunes members',
    vanity: 'Punish anyone who changes the vanity link',
};
const OWNER_ONLY = new Set(['trust', 'untrust', 'disable']);

function settingsEmbed(guild, config) {
    const limits = Object.entries(LIMITS).map(([key, base]) => {
        const limit = { ...base, ...(config.limits?.[key] ?? {}) };
        return `${limit.label}: **${limit.count}** in ${limit.window}s`;
    });
    const me = guild.members.me;
    const missing = [
        !me.permissions.has(PermissionFlagsBits.ViewAuditLog) && 'View Audit Log',
        !me.permissions.has(PermissionFlagsBits.ManageRoles) && 'Manage Roles',
        config.punishment === 'kick' && !me.permissions.has(PermissionFlagsBits.KickMembers) && 'Kick Members',
        config.punishment === 'ban' && !me.permissions.has(PermissionFlagsBits.BanMembers) && 'Ban Members',
    ].filter(Boolean);
    return new EmbedBuilder()
        .setColor(config.enabled ? 0x57f287 : 0x99aab5)
        .setTitle(`🛡️ Anti-nuke is ${config.enabled ? 'on' : 'off'}`)
        .addFields(
            { name: 'When someone goes over a limit', value: PUNISHMENTS[config.punishment], inline: true },
            { name: 'Alerts', value: config.logChannelId ? `<#${config.logChannelId}>` : 'Modlog channel', inline: true },
            { name: 'Limits', value: limits.join('\n') },
            { name: 'Also', value: Object.entries(FEATURES).map(([key, label]) => `${config[key] ? '✅' : '❌'} ${label}`).join('\n') },
            { name: `Trusted (${config.whitelist.length})`, value: config.whitelist.length ? config.whitelist.map((id) => `<@${id}>`).join(', ') : 'Just the owner' },
        )
        .setFooter({ text: missing.length ? `I'm missing: ${missing.join(', ')}. My role has to be above the people I punish.` : 'My role has to be above the people I punish. The owner and trusted people are never punished.' });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('antinuke')
        .setDescription('Stop raids and rogue staff from wrecking the server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand((sub) => sub.setName('enable').setDescription('Turn anti-nuke on')
            .addStringOption((opt) => opt.setName('punishment').setDescription('What happens to someone who goes over a limit (default: take their roles)')
                .addChoices(...Object.entries(PUNISHMENTS).map(([value, name]) => ({ name, value }))))
            .addChannelOption((opt) => opt.setName('alerts').setDescription('Where to post alerts (default: the modlog channel)').addChannelTypes(ChannelType.GuildText)))
        .addSubcommand((sub) => sub.setName('disable').setDescription('Turn anti-nuke off (owner only)'))
        .addSubcommand((sub) => sub.setName('limit').setDescription('Change how many of something is too many')
            .addStringOption((opt) => opt.setName('action').setDescription('What to limit').setRequired(true)
                .addChoices(...Object.entries(LIMITS).map(([value, { label }]) => ({ name: label, value }))))
            .addIntegerOption((opt) => opt.setName('count').setDescription('How many are allowed').setRequired(true).setMinValue(1).setMaxValue(100))
            .addIntegerOption((opt) => opt.setName('seconds').setDescription('In how many seconds (default: 60)').setMinValue(5).setMaxValue(3600)))
        .addSubcommand((sub) => sub.setName('punishment').setDescription('Change what happens to someone who goes over a limit')
            .addStringOption((opt) => opt.setName('punishment').setDescription('The punishment').setRequired(true)
                .addChoices(...Object.entries(PUNISHMENTS).map(([value, name]) => ({ name, value })))))
        .addSubcommand((sub) => sub.setName('toggle').setDescription('Turn an extra protection on or off')
            .addStringOption((opt) => opt.setName('protection').setDescription('Which one').setRequired(true)
                .addChoices(...Object.entries(FEATURES).map(([value, name]) => ({ name: name.slice(0, 100), value }))))
            .addBooleanOption((opt) => opt.setName('enabled').setDescription('On or off').setRequired(true)))
        .addSubcommand((sub) => sub.setName('trust').setDescription('Let someone skip anti-nuke, like a co-owner or a bot you trust (owner only)')
            .addUserOption((opt) => opt.setName('user').setDescription('Who to trust').setRequired(true)))
        .addSubcommand((sub) => sub.setName('untrust').setDescription('Stop trusting someone (owner only)')
            .addUserOption((opt) => opt.setName('user').setDescription('Who to stop trusting').setRequired(true)))
        .addSubcommand((sub) => sub.setName('settings').setDescription('See how anti-nuke is set up')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;
        const config = await store.get(guild.id);
        const isOwner = interaction.user.id === guild.ownerId;
        const trusted = isOwner || config.whitelist.includes(interaction.user.id);

        if (sub === 'settings') return reply(interaction, { embeds: [settingsEmbed(guild, config)] });
        if (OWNER_ONLY.has(sub) && !isOwner) return reply(interaction, fail('Only the server owner can do that.'));
        if (!trusted) return reply(interaction, fail('Only the server owner and people they trust with `/antinuke trust` can change anti-nuke.'));

        if (sub === 'enable') {
            const punishment = interaction.options.getString('punishment');
            const alerts = interaction.options.getChannel('alerts');
            if (alerts && !alerts.permissionsFor(guild.members.me)?.has([PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks])) {
                return reply(interaction, fail(`I can't post in ${alerts}.`));
            }
            const next = await store.update(guild.id, (data) => {
                data.enabled = true;
                if (punishment) data.punishment = punishment;
                if (alerts) data.logChannelId = alerts.id;
            });
            return reply(interaction, { content: ok('Anti-nuke is on.'), embeds: [settingsEmbed(guild, next)] });
        }

        if (sub === 'disable') {
            await store.update(guild.id, (data) => { data.enabled = false; });
            return reply(interaction, ok('Anti-nuke is off. Your settings are kept for next time.'));
        }

        if (sub === 'limit') {
            const action = interaction.options.getString('action', true);
            const count = interaction.options.getInteger('count', true);
            const seconds = interaction.options.getInteger('seconds') ?? 60;
            await store.update(guild.id, (data) => { data.limits = { ...data.limits, [action]: { count, window: seconds } }; });
            return reply(interaction, ok(`${LIMITS[action].label}: more than **${count}** in ${seconds} seconds gets someone punished.`));
        }

        if (sub === 'punishment') {
            const punishment = interaction.options.getString('punishment', true);
            await store.update(guild.id, (data) => { data.punishment = punishment; });
            return reply(interaction, ok(`Got it: ${PUNISHMENTS[punishment].toLowerCase()}.${punishment === 'strip' ? ' Bots that go over a limit are kicked instead.' : ''}`));
        }

        if (sub === 'toggle') {
            const key = interaction.options.getString('protection', true);
            const enabled = interaction.options.getBoolean('enabled', true);
            await store.update(guild.id, (data) => { data[key] = enabled; });
            return reply(interaction, ok(`${enabled ? 'On' : 'Off'}: ${FEATURES[key]}.`));
        }

        const user = interaction.options.getUser('user', true);
        if (sub === 'trust') {
            if (user.id === guild.ownerId) return reply(interaction, fail('The owner is always trusted.'));
            if (config.whitelist.includes(user.id)) return reply(interaction, fail(`${user} is already trusted.`));
            if (config.whitelist.length >= MAX_TRUSTED) return reply(interaction, fail(`You can trust up to ${MAX_TRUSTED} people and bots.`));
            await store.update(guild.id, (data) => { data.whitelist.push(user.id); });
            return reply(interaction, ok(`${user} is trusted. Anti-nuke won't stop anything they do, and they can change anti-nuke settings.`));
        }

        if (!config.whitelist.includes(user.id)) return reply(interaction, fail(`${user} isn't trusted.`));
        await store.update(guild.id, (data) => { data.whitelist = data.whitelist.filter((id) => id !== user.id); });
        return reply(interaction, ok(`${user} isn't trusted anymore.`));
    },
};
