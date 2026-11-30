const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { unjail } = require('../../../features/jail');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unjail')
        .setDescription('Unjail a member')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to unjail').setRequired(true)),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'Could not find that user.' });
        return respond(interaction, await unjail({ guild: interaction.guild, moderator: interaction.member, target }));
    },
};
