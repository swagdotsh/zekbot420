const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType, MessageFlags } = require('discord.js');
const { warningsReply } = require('../../features/warns');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warnings')
        .setDescription('View your warnings or another user\'s warnings')
        .setContexts(InteractionContextType.Guild)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to view warnings for').setRequired(false)),

    async execute(interaction) {
        if (!interaction.guild) return;

        const targetUser = interaction.options.getUser('user') || interaction.user;
        if (targetUser.id !== interaction.user.id && !interaction.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
            return interaction.reply({
                content: "You don't have permission to view other users' warnings. <:smirk2:1498272372539785286>",
                flags: MessageFlags.Ephemeral,
            });
        }

        return interaction.reply({ ...(await warningsReply(interaction.guild, targetUser)), flags: MessageFlags.Ephemeral });
    },
};
