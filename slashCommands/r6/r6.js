const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { r6StatsReply } = require('../../features/r6');

module.exports = {
    cooldown: 5,
    data: new SlashCommandBuilder()
        .setName('r6stats')
        .setDescription('Fetch Rainbow Six Siege stats for a player')
        .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
        .addStringOption((option) => option.setName('username').setDescription('The player\'s username').setRequired(true))
        .addStringOption((option) => option
            .setName('platform')
            .setDescription('Account platform (default: PC)')
            .addChoices(
                { name: 'PC', value: 'pc' },
                { name: 'PlayStation', value: 'psn' },
                { name: 'Xbox', value: 'xbox' }
            )),

    async execute(interaction) {
        await interaction.deferReply();
        const reply = await r6StatsReply(interaction.options.getString('username'), interaction.options.getString('platform') ?? 'pc');
        return interaction.editReply(reply);
    },
};
