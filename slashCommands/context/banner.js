const { ApplicationCommandType, ContextMenuCommandBuilder, MessageFlags } = require('discord.js');
const { fail } = require('../../ui');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Banner')
        .setType(ApplicationCommandType.User)
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    async execute(interaction) {
        const user = await interaction.targetUser.fetch(true).catch(() => interaction.targetUser);
        const member = interaction.guild ? await interaction.guild.members.fetch(user.id).catch(() => null) : null;
        const url = member?.bannerURL?.({ size: 4096 }) ?? user.bannerURL({ size: 4096 });
        if (!url) {
            return interaction.reply({ content: fail(`**${user.username}** doesn't have a banner.`), flags: MessageFlags.Ephemeral });
        }
        return interaction.reply(url);
    },
};
