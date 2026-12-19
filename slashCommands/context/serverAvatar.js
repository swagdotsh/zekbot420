const { ApplicationCommandType, ContextMenuCommandBuilder, InteractionContextType, MessageFlags } = require('discord.js');
const { fail } = require('../../ui');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Server Avatar')
        .setType(ApplicationCommandType.User)
        .setIntegrationTypes(0)
        .setContexts(InteractionContextType.Guild),

    async execute(interaction) {
        const member = await interaction.guild?.members.fetch(interaction.targetUser.id).catch(() => null);
        const url = member?.avatarURL({ size: 4096 });
        if (!url) {
            return interaction.reply({
                content: fail(`**${interaction.targetUser.username}** doesn't have a server avatar here. Their main one is ${interaction.targetUser.displayAvatarURL({ size: 4096 })}`),
                flags: MessageFlags.Ephemeral,
            });
        }
        return interaction.reply(url);
    },
};
