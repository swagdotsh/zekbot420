const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { mute } = require('../../../features/reactionMute');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('reactionmute')
        .setDescription('Prevent a member from adding reactions')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to reaction mute').setRequired(true))
        .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the reaction mute').setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'Could not find that user.' });

        return respond(interaction, await mute({
            guild: interaction.guild,
            member: interaction.member,
            moderator: interaction.user,
            target,
            reason: interaction.options.getString('reason')?.trim() || 'No reason specified',
            setupHint: '`/setup reactionmute`',
        }));
    },
};
