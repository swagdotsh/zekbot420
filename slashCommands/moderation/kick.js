const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { removeMember } = require('../../features/removals');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Kick a member from the server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
        .addUserOption((opt) =>
            opt
                .setName('user')
                .setDescription('The user to kick')
                .setRequired(true)
        )
        .addStringOption((opt) =>
            opt
                .setName('reason')
                .setDescription('Reason for the kick')
                .setRequired(false)
        ),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'User not found in this server.' });

        return respond(interaction, await removeMember('kick', {
            guild: interaction.guild,
            member: interaction.member,
            moderator: interaction.user,
            target,
            reason: interaction.options.getString('reason') || 'No reason specified',
        }));
    },
};
