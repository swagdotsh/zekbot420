const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { setBirthday } = require('../../features/birthdays');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setbirthday')
        .setDescription('Set your birthday for this server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addStringOption((opt) => opt.setName('date').setDescription('Your birthday, like 04/20 or 04/20/2004').setRequired(true))
        .addStringOption((opt) => opt.setName('timezone').setDescription('Your GMT timezone, like GMT-5, GMT+1, -8, or +05:30').setRequired(true)),

    async execute(interaction) {
        if (!interaction.guild) return;

        return respond(interaction, await setBirthday({
            guildId: interaction.guild.id,
            user: interaction.user,
            dateInput: interaction.options.getString('date', true).trim(),
            timezoneInput: interaction.options.getString('timezone', true).trim(),
        }), { ephemeral: true });
    },
};
