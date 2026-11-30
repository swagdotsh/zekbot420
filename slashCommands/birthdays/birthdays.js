const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { userBirthday, sendBirthdayList } = require('../../features/birthdays');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('birthdays')
        .setDescription('View server birthdays or a specific user birthday')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addUserOption((opt) => opt.setName('user').setDescription('User to check birthday for').setRequired(false)),

    async execute(interaction) {
        if (!interaction.guild) return;

        const targetUser = interaction.options.getUser('user');
        if (targetUser) return respond(interaction, await userBirthday(interaction.guild.id, targetUser));

        return sendBirthdayList({
            guild: interaction.guild,
            ownerId: interaction.user.id,
            send: (payload) => interaction.reply({ ...payload, fetchReply: true }),
        });
    },
};
