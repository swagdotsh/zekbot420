const { ApplicationCommandType, ContextMenuCommandBuilder, MessageFlags } = require('discord.js');
const { linkedUsername, nowPlayingEmbed, run } = require('../../features/lastfm');
const { fail } = require('../../ui');

module.exports = {
    data: new ContextMenuCommandBuilder()
        .setName('Now Playing')
        .setType(ApplicationCommandType.User)
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    async execute(interaction) {
        const user = interaction.targetUser;
        const username = await linkedUsername(user.id);
        if (!username) {
            const self = user.id === interaction.user.id;
            return interaction.reply({
                content: fail(self ? 'You haven\'t linked last.fm yet. Link it with `/fm connect`.' : `**${user.username}** hasn't linked their last.fm.`),
                flags: MessageFlags.Ephemeral,
            });
        }
        await interaction.deferReply();
        const member = interaction.guild ? await interaction.guild.members.fetch(user.id).catch(() => null) : null;
        const result = await run(() => nowPlayingEmbed(username, { member, user }), 'Couldn\'t reach last.fm right now. Try again in a moment.');
        return interaction.editReply(result.error ? fail(result.error) : result);
    },
};
