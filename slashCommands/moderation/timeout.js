const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { timeoutMember } = require('../../features/timeouts');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('timeout')
        .setDescription('Timeout a member from the server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to timeout').setRequired(true))
        .addStringOption((opt) => opt.setName('duration').setDescription('Timeout duration, for example 1m, 1h, or 1d').setRequired(true))
        .addStringOption((opt) => opt.setName('reason').setDescription('Reason for the timeout').setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'User not found in this server.' });

        return respond(interaction, await timeoutMember({
            guild: interaction.guild,
            member: interaction.member,
            moderator: interaction.user,
            target,
            durationText: interaction.options.getString('duration'),
            reason: interaction.options.getString('reason') || 'No reason specified',
        }));
    },
};
