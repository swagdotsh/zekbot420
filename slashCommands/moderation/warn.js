const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { addWarn } = require('../../features/warns');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Warn a member')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to warn').setRequired(true))
        .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the warning').setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        const reason = interaction.options.getString('reason')?.trim() || 'No reason specified';

        if (!target) return interaction.reply({ content: 'User not found in this server.', flags: MessageFlags.Ephemeral });
        if (target.id === interaction.user.id) return interaction.reply({ content: "You can't warn yourself.", flags: MessageFlags.Ephemeral });

        return interaction.reply(await addWarn({ client: interaction.client, guild: interaction.guild, target, moderator: interaction.user, reason }));
    },
};
