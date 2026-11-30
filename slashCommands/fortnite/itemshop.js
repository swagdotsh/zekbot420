const { SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { sendItemShop } = require('../../features/fortnite');

module.exports = {
    cooldown: 5,
    data: new SlashCommandBuilder()
        .setName('itemshop')
        .setDescription('View the current Fortnite item shop')
        .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
        .addStringOption((option) => option
            .setName('section')
            .setDescription('Which section to view (default: featured)')
            .addChoices(
                { name: 'Featured', value: 'featured' },
                { name: 'Daily', value: 'daily' }
            )),

    async execute(interaction) {
        await interaction.deferReply();
        return sendItemShop({
            section: interaction.options.getString('section') ?? 'featured',
            ownerId: interaction.user.id,
            send: (payload) => interaction.editReply(payload),
        });
    },
};
