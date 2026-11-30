const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { removeMember } = require('../../features/removals');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Ban a member from the server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
        .addUserOption((opt) =>
            opt
                .setName('user')
                .setDescription('The user to ban')
                .setRequired(true)
        )
        .addStringOption((opt) =>
            opt
                .setName('reason')
                .setDescription('Reason for the ban')
                .setRequired(false)
        ),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'User not found in this server.' });

        return respond(interaction, await removeMember('ban', {
            guild: interaction.guild,
            member: interaction.member,
            moderator: interaction.user,
            target,
            reason: interaction.options.getString('reason') || 'No reason specified',
        }));
    },
};
