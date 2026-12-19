const { ApplicationCommandType, ContextMenuCommandBuilder } = require('discord.js');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Avatar')
        .setType(ApplicationCommandType.User)
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    execute(interaction) {
        return interaction.reply(interaction.targetUser.displayAvatarURL({ size: 4096 }));
    },
};
