const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { unmute } = require('../../../features/reactionMute');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unreactionmute')
        .setDescription('Remove a reaction mute from a member')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to remove reaction mute from').setRequired(true))
        .addStringOption((opt) => opt.setName('reason').setDescription('Reason for removing the reaction mute').setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'Could not find that user.' });

        return respond(interaction, await unmute({
            guild: interaction.guild,
            moderator: interaction.user,
            target,
            reason: interaction.options.getString('reason')?.trim() || 'No reason specified',
            setupHint: '`/setup reactionmute`',
        }));
    },
};
