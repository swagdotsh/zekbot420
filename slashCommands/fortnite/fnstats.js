const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { fnStatsReply } = require('../../features/fortnite');

module.exports = {
    cooldown: 5,
    data: new SlashCommandBuilder()
        .setName('fnstats')
        .setDescription('Fetch Fortnite BR stats for a player')
        .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
        .addStringOption((option) => option.setName('username').setDescription('The player\'s username').setRequired(true))
        .addStringOption((option) => option
            .setName('platform')
            .setDescription('Account platform (default: epic)')
            .addChoices(
                { name: 'Epic', value: 'epic' },
                { name: 'PlayStation', value: 'psn' },
                { name: 'Xbox', value: 'xbl' }
            ))
        .addStringOption((option) => option
            .setName('window')
            .setDescription('Time window (default: lifetime)')
            .addChoices(
                { name: 'Lifetime', value: 'lifetime' },
                { name: 'Season', value: 'season' }
            )),

    async execute(interaction) {
        await interaction.deferReply();
        return interaction.editReply(await fnStatsReply(
            interaction.options.getString('username'),
            interaction.options.getString('platform') ?? 'epic',
            interaction.options.getString('window') ?? 'lifetime'
        ));
    },
};
