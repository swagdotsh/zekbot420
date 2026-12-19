const { InteractionContextType, SlashCommandBuilder } = require('discord.js');
const { accountAgeReply } = require('../../features/lookups');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 5,
    data: new SlashCommandBuilder()
        .setName('youngest')
        .setDescription('The newest Discord accounts in this server')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .addIntegerOption((opt) => opt.setName('count').setDescription('How many to show (default: 10)').setMinValue(1).setMaxValue(25)),

    async execute(interaction) {
        await interaction.deferReply({ loadingText: 'Checking everyone\'s account age...' });
        const result = await accountAgeReply(interaction.guild, 'youngest', interaction.options.getInteger('count') ?? 10);
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
