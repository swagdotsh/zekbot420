const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { addReaction } = require('../../features/reactions');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('react')
        .setDescription('Add a reaction to a message.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addStringOption(option =>
            option
                .setName('emoji')
                .setDescription('The emoji to react with.')
                .setRequired(true)
        )
        .addStringOption(option =>
            option
                .setName('message_id')
                .setDescription('The ID of the message to react to.')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!interaction.guild) return;
        return respond(interaction, await addReaction({
            member: interaction.member,
            channel: interaction.channel,
            emoji: interaction.options.getString('emoji', true),
            target: { messageId: interaction.options.getString('message_id', true) },
        }), { ephemeral: true });
    },
};
