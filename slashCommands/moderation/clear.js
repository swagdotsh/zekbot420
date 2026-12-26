const {
    SlashCommandBuilder,
    InteractionContextType,
    PermissionFlagsBits,
    MessageFlags
} = require('discord.js');
const { logClearMessages } = require('../../log');
const { clearedText, transcript } = require('../../features/clear');
const { fail } = require('../../ui');

module.exports = {
    cooldown: 3,
    data: new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Clear messages')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addIntegerOption((opt) =>
            opt
                .setName('amount')
                .setDescription('Number of messages to clear')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(100)
        ),

    async execute(interaction) {
        const amount = interaction.options.getInteger('amount');

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const messages = await interaction.channel.messages.fetch({ limit: amount });
            const deleted = await interaction.channel.bulkDelete(messages, true);
            const cleared = messages.filter((msg) => deleted.has(msg.id));

            await interaction.editReply(clearedText(cleared.size, messages.size));
            if (cleared.size) await logClearMessages(interaction.client, interaction, interaction.user, cleared.size, transcript(cleared));
        } catch (err) {
            console.error(err);
            return interaction.editReply(fail('Failed to clear messages.'));
        }
    }
};
