const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { removeWarns } = require('../../features/warns');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unwarn')
        .setDescription('Remove warnings from a member')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to remove warnings from').setRequired(true))
        .addStringOption((opt) => opt
            .setName('mode')
            .setDescription('How to remove warnings')
            .setRequired(false)
            .addChoices(
                { name: 'Most recent warning', value: 'recent' },
                { name: 'Specific warning ID', value: 'id' }
            ))
        .addIntegerOption((opt) => opt.setName('amount').setDescription('Amount of recent warnings to remove').setRequired(false).setMinValue(1))
        .addIntegerOption((opt) => opt.setName('warn_id').setDescription('Specific warning ID to remove').setRequired(false).setMinValue(1))
        .addStringOption((opt) => opt.setName('note').setDescription('Optional note for the unwarn').setRequired(false)),

    async execute(interaction) {
        const ephemeral = (content) => interaction.reply({ content, flags: MessageFlags.Ephemeral });
        const target = interaction.options.getMember('user');
        const mode = interaction.options.getString('mode') || 'recent';
        const warnId = interaction.options.getInteger('warn_id');

        if (!target) return ephemeral('User not found in this server.');
        if (target.id === interaction.user.id) return ephemeral("You can't unwarn yourself.");
        if (mode === 'id' && !warnId) return ephemeral('Please provide `warn_id` when using specific warning ID mode.');

        const result = await removeWarns({
            client: interaction.client,
            guild: interaction.guild,
            target,
            moderator: interaction.user,
            warnId: mode === 'id' ? warnId : null,
            amount: interaction.options.getInteger('amount') || 1,
            note: interaction.options.getString('note')?.trim() || '',
        });
        return result.error ? ephemeral(result.error) : interaction.reply(result.content);
    },
};
