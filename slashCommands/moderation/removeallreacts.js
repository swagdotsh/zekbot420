const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { removeAllReactions } = require('../../features/reactions');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('removeallreacts')
        .setDescription('Remove all reactions from a message.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .addStringOption(option =>
            option
                .setName('message_id')
                .setDescription('The ID of the message to remove all reactions from.')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!interaction.guild) return;
        return respond(interaction, await removeAllReactions({
            member: interaction.member,
            channel: interaction.channel,
            target: { messageId: interaction.options.getString('message_id', true) },
        }), { ephemeral: true });
    },
};
