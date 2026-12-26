const { ChannelType, EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const badges = require('../../badges');
const { reactionRoleBlocker } = require('../../reactionRoles');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });

module.exports = {
    data: new SlashCommandBuilder()
        .setName('badge')
        .setDescription('Give a role to members who wear the server tag or rep the server in their status')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .addSubcommand((sub) => sub.setName('setup').setDescription('Pick the role to give out')
            .addRoleOption((opt) => opt.setName('role').setDescription('The badge role').setRequired(true))
            .addBooleanOption((opt) => opt.setName('server_tag').setDescription('Give it to people wearing this server\'s tag (default: on)'))
            .addChannelOption((opt) => opt.setName('log_channel').setDescription('Post when the role is given or taken').addChannelTypes(ChannelType.GuildText)))
        .addSubcommand((sub) => sub.setName('addtext').setDescription('Give the role to people with this text in their custom status')
            .addStringOption((opt) => opt.setName('text').setDescription('Like your vanity link, such as /myserver or discord.gg/myserver').setRequired(true).setMinLength(2).setMaxLength(100)))
        .addSubcommand((sub) => sub.setName('removetext').setDescription('Stop looking for some status text')
            .addStringOption((opt) => opt.setName('text').setDescription('The text to stop looking for').setRequired(true).setAutocomplete(true)))
        .addSubcommand((sub) => sub.setName('sync').setDescription('Check everyone now instead of waiting'))
        .addSubcommand((sub) => sub.setName('settings').setDescription('See how badges are set up'))
        .addSubcommand((sub) => sub.setName('disable').setDescription('Stop giving out the badge role')
            .addBooleanOption((opt) => opt.setName('take_back').setDescription('Take the role back from people who got it this way (default: no)'))),

    async autocomplete(interaction) {
        const config = await badges.store.get(interaction.guild.id);
        const typed = interaction.options.getFocused().toLowerCase();
        return interaction.respond(config.texts.filter((t) => t.toLowerCase().includes(typed)).slice(0, 25).map((t) => ({ name: t, value: t })));
    },

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;
        const presencesOn = Boolean(interaction.client.options.intents.has?.('GuildPresences'));

        if (sub === 'setup') {
            const role = interaction.options.getRole('role', true);
            const problem = reactionRoleBlocker(interaction.member, role);
            if (problem) return reply(interaction, fail(problem.replace('by reacting', 'as a badge')));
            const serverTag = interaction.options.getBoolean('server_tag');
            const logChannel = interaction.options.getChannel('log_channel');
            await badges.store.update(guild.id, (data) => {
                if (data.roleId !== role.id) data.granted = [];
                data.roleId = role.id;
                if (serverTag !== null) data.serverTag = serverTag;
                if (logChannel) data.logChannelId = logChannel.id;
            });
            badges.enabledGuilds.add(guild.id);
            const config = await badges.store.get(guild.id);
            await interaction.deferReply({ flags: MessageFlags.Ephemeral, loadingText: 'Checking everyone...' });
            const result = await badges.sweep(guild);
            if (result.error) return interaction.editReply(fail(result.error));
            const what = [config.serverTag && 'wear this server\'s tag', config.texts.length && 'have the status text you pick'].filter(Boolean);
            return interaction.editReply({
                content: ok(`${what.length ? `Members who ${what.join(' or ')} get ${role}.` : `${role} is the badge role, but nothing earns it yet.`} I gave it to ${result.given} member${result.given === 1 ? '' : 's'} so far.`) +
                    (config.texts.length ? '' : '\n-# Add status text to look for, like your vanity link, with `/badge addtext`.'),
                allowedMentions: { parse: [] },
            });
        }

        const config = await badges.store.get(guild.id);

        if (sub === 'addtext') {
            const text = interaction.options.getString('text', true).trim();
            if (config.texts.some((t) => t.toLowerCase() === text.toLowerCase())) return reply(interaction, fail(`I'm already looking for **${text}**.`));
            if (config.texts.length >= badges.MAX_TEXTS) return reply(interaction, fail(`You can look for up to ${badges.MAX_TEXTS} different texts.`));
            await badges.store.update(guild.id, (data) => { data.texts.push(text); });
            return reply(interaction, ok(`Members with **${text}** in their custom status ${config.roleId ? `get <@&${config.roleId}>` : 'will get the badge role once you pick one with `/badge setup`'}.`) +
                (presencesOn ? '' : '\n-# Status text needs the Presence Intent turned on for the bot, so this won\'t work until it is.'));
        }

        if (sub === 'removetext') {
            const text = interaction.options.getString('text', true).trim().toLowerCase();
            if (!config.texts.some((t) => t.toLowerCase() === text)) return reply(interaction, fail('I\'m not looking for that.'));
            await badges.store.update(guild.id, (data) => { data.texts = data.texts.filter((t) => t.toLowerCase() !== text); });
            return reply(interaction, ok('Removed it. People who only had that text lose the role at the next check, or now with `/badge sync`.'));
        }

        if (sub === 'sync') {
            if (!config.roleId) return reply(interaction, fail('Set up the badge role first with `/badge setup`.'));
            await interaction.deferReply({ flags: MessageFlags.Ephemeral, loadingText: 'Checking everyone...' });
            const result = await badges.sweep(guild);
            if (result.error) return interaction.editReply(fail(result.error));
            return interaction.editReply(ok(`Done. Gave the role to ${result.given} and took it from ${result.taken}.`));
        }

        if (sub === 'disable') {
            if (!config.roleId) return reply(interaction, fail('Badges are already off.'));
            const takeBack = interaction.options.getBoolean('take_back') ?? false;
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            let taken = 0;
            const role = guild.roles.cache.get(config.roleId);
            if (takeBack && role) {
                for (const id of config.granted) {
                    const member = await guild.members.fetch(id).catch(() => null);
                    if (member?.roles.cache.has(role.id) && await member.roles.remove(role, 'Badges turned off').then(() => true).catch(() => false)) taken++;
                }
            }
            await badges.store.update(guild.id, (data) => { data.roleId = null; data.granted = []; });
            badges.enabledGuilds.delete(guild.id);
            return interaction.editReply(ok(`Badges are off.${takeBack ? ` Took the role back from ${taken} member${taken === 1 ? '' : 's'}.` : ''}`));
        }

        const role = config.roleId ? guild.roles.cache.get(config.roleId) : null;
        const embed = new EmbedBuilder()
            .setColor(role?.color || 0x5865f2)
            .setTitle('Badges')
            .addFields(
                { name: 'Role', value: role ? `${role} (${role.members.size} have it)` : 'Off', inline: true },
                { name: 'Server tag', value: config.serverTag ? 'Counts' : 'Doesn\'t count', inline: true },
                { name: 'Log channel', value: config.logChannelId ? `<#${config.logChannelId}>` : 'None', inline: true },
                { name: 'Status text', value: config.texts.length ? config.texts.map((t) => `\`${t}\``).join(', ') : 'None' },
            )
            .setFooter({ text: `Checked when someone changes their status or tag, and every 30 minutes.${presencesOn ? '' : ' Status text needs the Presence Intent.'}` });
        return reply(interaction, { embeds: [embed] });
    },
};
