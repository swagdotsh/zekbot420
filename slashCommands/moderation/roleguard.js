const { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { MAX_GUARDS, guardStore } = require('../../roleProtection');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
const MAX_ALLOWED = 10;

function describe(guard) {
    const who = [...(guard.allowedRoles ?? []).map((id) => `<@&${id}>`), ...(guard.allowedUsers ?? []).map((id) => `<@${id}>`)];
    return [
        `Can give it: the owner${who.length ? `, ${who.join(', ')}` : ''}`,
        guard.guardRemoval ? 'Taking it away is guarded too' : null,
        guard.punish ? `Timeout for ${guard.punish}m if someone else tries` : null,
    ].filter(Boolean).join('\n');
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roleguard')
        .setDescription('Only let certain people give out a role')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sub) => sub.setName('add').setDescription('Guard a role')
            .addRoleOption((opt) => opt.setName('role').setDescription('The role to guard').setRequired(true))
            .addRoleOption((opt) => opt.setName('allow_role').setDescription('Members with this role can still give it'))
            .addUserOption((opt) => opt.setName('allow_user').setDescription('This person can still give it'))
            .addBooleanOption((opt) => opt.setName('guard_removal').setDescription('Also stop others from taking it away (default: no)'))
            .addIntegerOption((opt) => opt.setName('timeout').setDescription('Time out whoever tries, for this many minutes (default: don\'t)').setMinValue(1).setMaxValue(40320)))
        .addSubcommand((sub) => sub.setName('allow').setDescription('Let another role or person give a guarded role')
            .addRoleOption((opt) => opt.setName('role').setDescription('The guarded role').setRequired(true))
            .addRoleOption((opt) => opt.setName('allow_role').setDescription('Members with this role can give it'))
            .addUserOption((opt) => opt.setName('allow_user').setDescription('This person can give it')))
        .addSubcommand((sub) => sub.setName('disallow').setDescription('Stop a role or person from giving a guarded role')
            .addRoleOption((opt) => opt.setName('role').setDescription('The guarded role').setRequired(true))
            .addRoleOption((opt) => opt.setName('allow_role').setDescription('The role to take off the list'))
            .addUserOption((opt) => opt.setName('allow_user').setDescription('The person to take off the list')))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Stop guarding a role')
            .addRoleOption((opt) => opt.setName('role').setDescription('The role').setRequired(true)))
        .addSubcommand((sub) => sub.setName('list').setDescription('See every guarded role')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;
        const role = interaction.options.getRole('role');
        const allowRole = interaction.options.getRole('allow_role');
        const allowUser = interaction.options.getUser('allow_user');
        const config = await guardStore.get(guild.id);

        if (sub === 'add') {
            if (role.id === guild.id || role.managed) return reply(interaction, fail(`${role} can't be guarded.`));
            if (!config.guards[role.id] && Object.keys(config.guards).length >= MAX_GUARDS) return reply(interaction, fail(`You can guard up to ${MAX_GUARDS} roles.`));
            const guard = {
                allowedRoles: allowRole ? [allowRole.id] : [],
                allowedUsers: allowUser ? [allowUser.id] : [],
                guardRemoval: interaction.options.getBoolean('guard_removal') ?? false,
                punish: interaction.options.getInteger('timeout') ?? 0,
            };
            await guardStore.update(guild.id, (data) => { data.guards[role.id] = guard; });
            const notes = [];
            if (!role.editable) notes.push(`${role} is above my highest role, so I can't undo changes to it. Move my role above it.`);
            if (!guild.members.me.permissions.has(PermissionFlagsBits.ViewAuditLog)) notes.push('I need `View Audit Log` to see who gives roles.');
            return reply(interaction, ok(`${role} is guarded. If anyone else gives it out, I take it back.\n${describe(guard)}`) + (notes.length ? `\n-# ${notes.join(' ')}` : ''));
        }

        if (sub === 'allow' || sub === 'disallow') {
            if (!config.guards[role.id]) return reply(interaction, fail(`${role} isn't guarded. Guard it with \`/roleguard add\`.`));
            if (!allowRole && !allowUser) return reply(interaction, fail('Pick a role or a person.'));
            let tooMany = false;
            await guardStore.update(guild.id, (data) => {
                const guard = data.guards[role.id];
                if (sub === 'allow') {
                    if (allowRole && !guard.allowedRoles.includes(allowRole.id)) guard.allowedRoles.push(allowRole.id);
                    if (allowUser && !guard.allowedUsers.includes(allowUser.id)) guard.allowedUsers.push(allowUser.id);
                    if (guard.allowedRoles.length > MAX_ALLOWED || guard.allowedUsers.length > MAX_ALLOWED) tooMany = true;
                    guard.allowedRoles = guard.allowedRoles.slice(0, MAX_ALLOWED);
                    guard.allowedUsers = guard.allowedUsers.slice(0, MAX_ALLOWED);
                } else {
                    guard.allowedRoles = guard.allowedRoles.filter((id) => id !== allowRole?.id);
                    guard.allowedUsers = guard.allowedUsers.filter((id) => id !== allowUser?.id);
                }
            });
            const next = (await guardStore.get(guild.id)).guards[role.id];
            return reply(interaction, (tooMany ? fail(`Only ${MAX_ALLOWED} roles and ${MAX_ALLOWED} people can be on the list.`) : ok(`Updated ${role}.`)) + `\n${describe(next)}`);
        }

        if (sub === 'remove') {
            if (!config.guards[role.id]) return reply(interaction, fail(`${role} isn't guarded.`));
            await guardStore.update(guild.id, (data) => { delete data.guards[role.id]; });
            return reply(interaction, ok(`${role} isn't guarded anymore.`));
        }

        const entries = Object.entries(config.guards);
        if (!entries.length) return reply(interaction, 'No roles are guarded. Guard one with `/roleguard add`.');
        const embed = new EmbedBuilder().setColor(0xfaa61a).setTitle('Guarded roles');
        for (const [id, guard] of entries.slice(0, 25)) embed.addFields({ name: guild.roles.cache.get(id)?.name ?? 'Deleted role', value: describe(guard) });
        return reply(interaction, { embeds: [embed] });
    },
};
