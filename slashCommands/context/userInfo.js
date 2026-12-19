const { ApplicationCommandType, ContextMenuCommandBuilder } = require('discord.js');
const { userInfoReply } = require('../../features/lookups');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('User Info')
        .setType(ApplicationCommandType.User)
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    async execute(interaction) {
        return interaction.reply(await userInfoReply(interaction.targetUser, interaction.guild));
    },
};
