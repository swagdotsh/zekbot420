const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { removeBotReaction } = require('../../features/reactions');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removereact')
        .setDescription('Remove one of the bot reactions from a message.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addStringOption(option =>
            option
                .setName('emoji')
                .setDescription('The emoji reaction to remove.')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('message_id')
                .setDescription('The ID of the message to remove the reaction from.')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!interaction.guild) return;
        return respond(interaction, await removeBotReaction({
            member: interaction.member,
            channel: interaction.channel,
            emoji: interaction.options.getString('emoji', true),
            target: { messageId: interaction.options.getString('message_id', true) },
        }), { ephemeral: true });
    },
};
