const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { emojiRequestError, createEmoji } = require('../../features/emoji');

module.exports = {
    cooldown: 5,
    data: new SlashCommandBuilder()
        .setName('addemoji')
        .setDescription('Add an emoji to the server from a link or attachment')
        .addStringOption((option) => option.setName('name').setDescription('The emoji name').setRequired(true))
        .addStringOption((option) => option.setName('url').setDescription('A direct image/gif URL').setRequired(false))
        .addAttachmentOption((option) => option.setName('file').setDescription('An image/gif file to use as the emoji').setRequired(false)),

    async execute(interaction) {
        const attachment = interaction.options.getAttachment('file');
        const request = {
            guild: interaction.guild,
            member: interaction.member,
            name: interaction.options.getString('name', true),
            url: attachment?.url || interaction.options.getString('url'),
            attachment,
        };
        const error = emojiRequestError(request);
        if (error) return interaction.reply({ content: error, flags: MessageFlags.Ephemeral });

        await interaction.deferReply();
        return interaction.editReply(await createEmoji(request));
    },
};
