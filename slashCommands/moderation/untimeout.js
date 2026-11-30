const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { untimeoutMember } = require('../../features/timeouts');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('untimeout')
        .setDescription('Remove a timeout from a member')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to remove timeout from').setRequired(true)),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'User not found in this server.' });
        return respond(interaction, await untimeoutMember({ guild: interaction.guild, moderator: interaction.user, target }));
    },
};
