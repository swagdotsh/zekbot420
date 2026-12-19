const { EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const boosterRoles = require('../../boosterRoles');
const { isValidHexColor, normalizeHexColor } = require('../../welcomeStore');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
const BLOCKED_NAMES = /^(@?everyone|@?here|admin(istrator)?|mod(erator)?|owner|staff)$/i;
const MOD_SUBS = new Set(['setup', 'disable', 'list', 'remove']);

function parseColor(input) {
    if (!input) return { color: null };
    if (!isValidHexColor(input.trim())) return { error: 'Colors are hex codes like `#ff66cc`.' };
    return { color: normalizeHexColor(input.trim()) };
}

function cleanName(input) {
    const name = input.trim().replace(/\s+/g, ' ');
    if (!name || BLOCKED_NAMES.test(name)) return { error: 'Pick a different name.' };
    return { name };
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boosterrole')
        .setDescription('Boosters can make their own role with a name, color and icon')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addSubcommand((sub) => sub.setName('create').setDescription('Make your booster role')
            .addStringOption((opt) => opt.setName('name').setDescription('The role\'s name').setRequired(true).setMaxLength(100))
            .addStringOption((opt) => opt.setName('color').setDescription('A hex color like #ff66cc').setMaxLength(7)))
        .addSubcommand((sub) => sub.setName('name').setDescription('Rename your booster role')
            .addStringOption((opt) => opt.setName('name').setDescription('The new name').setRequired(true).setMaxLength(100)))
        .addSubcommand((sub) => sub.setName('color').setDescription('Change your booster role\'s color')
            .addStringOption((opt) => opt.setName('color').setDescription('A hex color like #ff66cc, or "none"').setRequired(true).setMaxLength(7)))
        .addSubcommand((sub) => sub.setName('icon').setDescription('Give your booster role an icon (needs boost level 2)')
            .addStringOption((opt) => opt.setName('emoji').setDescription('An emoji, or a custom emoji'))
            .addAttachmentOption((opt) => opt.setName('image').setDescription('Or an image, up to 256 KB')))
        .addSubcommand((sub) => sub.setName('delete').setDescription('Delete your booster role'))
        .addSubcommand((sub) => sub.setName('setup').setDescription('Turn booster roles on (Manage Roles)')
            .addRoleOption((opt) => opt.setName('above').setDescription('Put new booster roles right above this role (default: right below mine)')))
        .addSubcommand((sub) => sub.setName('disable').setDescription('Turn booster roles off (Manage Roles)')
            .addBooleanOption((opt) => opt.setName('delete_roles').setDescription('Delete every booster role too (default: no)')))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Delete someone\'s booster role (Manage Roles)')
            .addUserOption((opt) => opt.setName('user').setDescription('Whose role').setRequired(true)))
        .addSubcommand((sub) => sub.setName('list').setDescription('See every booster role (Manage Roles)')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;
        const member = interaction.member;

        if (MOD_SUBS.has(sub) && !interaction.memberPermissions.has(PermissionFlagsBits.ManageRoles)) {
            return reply(interaction, fail('You need the `Manage Roles` permission for that.'));
        }

        if (sub === 'setup') {
            const anchor = interaction.options.getRole('above');
            if (anchor && anchor.position >= guild.members.me.roles.highest.position) return reply(interaction, fail(`${anchor} is above my highest role, so I couldn't put roles there.`));
            await boosterRoles.store.update(guild.id, (data) => { data.enabled = true; data.anchorRoleId = anchor?.id ?? null; });
            return reply(interaction, ok(`Booster roles are on. Boosters can make one with \`/boosterrole create\`, and it's deleted when they stop boosting. New roles go ${anchor ? `right above ${anchor}` : 'right below my highest role'}.`) +
                (guild.features.includes('ROLE_ICONS') ? '' : '\n-# Role icons need boost level 2, so `/boosterrole icon` won\'t work yet.'));
        }

        if (sub === 'disable') {
            const config = await boosterRoles.store.get(guild.id);
            const wipe = interaction.options.getBoolean('delete_roles') ?? false;
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            let deleted = 0;
            if (wipe) for (const userId of Object.keys(config.roles)) if (await boosterRoles.removeRole(guild, userId, 'Booster roles turned off')) deleted++;
            await boosterRoles.store.update(guild.id, (data) => { data.enabled = false; });
            return interaction.editReply(ok(`Booster roles are off.${wipe ? ` Deleted ${deleted} role${deleted === 1 ? '' : 's'}.` : ' Existing roles stay until their owners stop boosting.'}`));
        }

        if (sub === 'remove') {
            const user = interaction.options.getUser('user', true);
            const removed = await boosterRoles.removeRole(guild, user.id, `Removed by ${interaction.user.tag}`);
            return reply(interaction, removed ? ok(`Deleted ${user}'s booster role.`) : fail(`${user} doesn't have a booster role.`));
        }

        if (sub === 'list') {
            const config = await boosterRoles.store.get(guild.id);
            const entries = Object.entries(config.roles);
            const embed = new EmbedBuilder()
                .setColor(0xf47fff)
                .setTitle(`Booster roles (${entries.length})`)
                .setDescription(entries.length ? entries.slice(0, 50).map(([userId, roleId]) => `<@${userId}> - <@&${roleId}>`).join('\n') : 'Nobody has made one yet.')
                .setFooter({ text: config.enabled ? 'Booster roles are on.' : 'Booster roles are off.' });
            return reply(interaction, { embeds: [embed] });
        }

        try {
            if (sub === 'create') {
                const named = cleanName(interaction.options.getString('name', true));
                if (named.error) return reply(interaction, fail(named.error));
                const parsed = parseColor(interaction.options.getString('color'));
                if (parsed.error) return reply(interaction, fail(parsed.error));
                const result = await boosterRoles.createRole(member, { name: named.name, color: parsed.color });
                if (result.error) return reply(interaction, fail(result.error));
                return reply(interaction, ok(`Made ${result.role} and gave it to you. Thanks for boosting! 💖`));
            }

            if (sub === 'name') {
                const named = cleanName(interaction.options.getString('name', true));
                if (named.error) return reply(interaction, fail(named.error));
                const result = await boosterRoles.editRole(member, { name: named.name });
                return reply(interaction, result.error ? fail(result.error) : ok(`Renamed your role to ${result.role}.`));
            }

            if (sub === 'color') {
                const input = interaction.options.getString('color', true).trim();
                const parsed = /^none$/i.test(input) ? { color: 0 } : parseColor(input);
                if (parsed.error) return reply(interaction, fail(parsed.error));
                const result = await boosterRoles.editRole(member, { color: parsed.color });
                return reply(interaction, result.error ? fail(result.error) : ok(`Updated the color of ${result.role}.`));
            }

            if (sub === 'icon') {
                if (!guild.features.includes('ROLE_ICONS')) return reply(interaction, fail('Role icons need boost level 2.'));
                await interaction.deferReply({ flags: MessageFlags.Ephemeral });
                const icon = await boosterRoles.iconFromInput({
                    attachment: interaction.options.getAttachment('image'),
                    emoji: interaction.options.getString('emoji'),
                    client: interaction.client,
                });
                if (icon.error) return interaction.editReply(fail(icon.error));
                const result = await boosterRoles.editRole(member, { icon: icon.icon ?? null, unicodeEmoji: icon.unicodeEmoji ?? null });
                return interaction.editReply(result.error ? fail(result.error) : ok(icon.icon || icon.unicodeEmoji ? `Updated the icon of ${result.role}.` : `Removed the icon from ${result.role}.`));
            }

            if (sub === 'delete') {
                const removed = await boosterRoles.removeRole(guild, member.id, `Deleted by ${interaction.user.tag}`);
                return reply(interaction, removed ? ok('Deleted your booster role.') : fail('You don\'t have a booster role.'));
            }
        } catch (error) {
            console.error(`/boosterrole ${sub} failed:`, error);
            const payload = fail('I couldn\'t do that. Make sure my role is above the booster roles and I have `Manage Roles`.');
            return interaction.deferred ? interaction.editReply(payload) : reply(interaction, payload);
        }
        return null;
    },
};
