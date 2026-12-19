const { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { MAX_CAPS, capStore, fullMembers } = require('../../roleProtection');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rolecap')
        .setDescription('Limit how many members can have a role')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .addSubcommand((sub) => sub.setName('set').setDescription('Cap a role')
            .addRoleOption((opt) => opt.setName('role').setDescription('The role').setRequired(true))
            .addIntegerOption((opt) => opt.setName('max').setDescription('Most members that can have it').setRequired(true).setMinValue(0).setMaxValue(100000)))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Take the cap off a role')
            .addRoleOption((opt) => opt.setName('role').setDescription('The role').setRequired(true)))
        .addSubcommand((sub) => sub.setName('list').setDescription('See every capped role')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (sub === 'set') {
            const role = interaction.options.getRole('role', true);
            const max = interaction.options.getInteger('max', true);
            if (role.id === guild.id || role.managed) return reply(interaction, fail(`${role} can't be capped.`));
            const config = await capStore.get(guild.id);
            if (config.caps[role.id] === undefined && Object.keys(config.caps).length >= MAX_CAPS) return reply(interaction, fail(`You can cap up to ${MAX_CAPS} roles.`));
            await capStore.update(guild.id, (data) => { data.caps[role.id] = max; });
            await fullMembers(guild);
            const over = role.members.size - max;
            const notes = [];
            if (!role.editable) notes.push(`${role} is above my highest role, so I can't take it away. Move my role above it.`);
            if (over > 0) notes.push(`${role.members.size} members already have it. I won't take it from them, but nobody else can get it until it's under ${max}.`);
            return reply(interaction, ok(`Only **${max}** member${max === 1 ? '' : 's'} can have ${role} now. If someone gets it past that, I take it back.`) + (notes.length ? `\n-# ${notes.join(' ')}` : ''));
        }

        if (sub === 'remove') {
            const role = interaction.options.getRole('role', true);
            const config = await capStore.get(guild.id);
            if (config.caps[role.id] === undefined) return reply(interaction, fail(`${role} isn't capped.`));
            await capStore.update(guild.id, (data) => { delete data.caps[role.id]; });
            return reply(interaction, ok(`${role} isn't capped anymore.`));
        }

        const config = await capStore.get(guild.id);
        const entries = Object.entries(config.caps);
        if (!entries.length) return reply(interaction, 'No roles are capped. Cap one with `/rolecap set`.');
        await fullMembers(guild);
        return reply(interaction, {
            embeds: [new EmbedBuilder()
                .setColor(0xfaa61a)
                .setTitle('Role caps')
                .setDescription(entries.map(([id, max]) => {
                    const role = guild.roles.cache.get(id);
                    return role ? `${role} - ${role.members.size}/${max}${role.members.size >= max ? ' (full)' : ''}` : `~~deleted role~~ - max ${max}`;
                }).join('\n'))],
        });
    },
};
