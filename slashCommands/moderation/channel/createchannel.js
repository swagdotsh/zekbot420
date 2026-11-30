const { ChannelType, PermissionFlagsBits, SlashCommandBuilder, InteractionContextType } = require('discord.js');
const { createChannelPermissionError, createTextChannel } = require('../../../features/channels');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('createchannel')
        .setDescription('Quickly create a text channel.')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
        .addStringOption((option) => option.setName('name').setDescription('The name of the channel to create.').setRequired(true))
        .addChannelOption((option) => option
            .setName('category')
            .setDescription('The category where the channel should be created.')
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(false))
        .addRoleOption((option) => option
            .setName('role')
            .setDescription('The only role that should be able to access the channel. Makes it private.')
            .setRequired(false)),

    async execute(interaction) {
        if (!interaction.guild) return respond(interaction, { error: 'This command can only be used in a server.' });

        const denied = createChannelPermissionError(interaction.member);
        if (denied) return respond(interaction, { error: denied });

        return respond(interaction, await createTextChannel({
            guild: interaction.guild,
            name: interaction.options.getString('name', true),
            category: interaction.options.getChannel('category'),
            role: interaction.options.getRole('role'),
        }));
    },
};
