const { slashCommand, usernameOption } = require('../../features/lastfmCommands');
const { nowPlayingEmbed, run } = require('../../features/lastfm');

module.exports = slashCommand({
    name: 'nowplaying',
    description: 'Show your current or most recently played track (last.fm)',
    options: (b) => b.addStringOption((opt) => usernameOption(opt).setDescription('last.fm username (optional if linked)')),
    missingUser: 'Provide a last.fm username or link your account with `/fm connect`.',
    run: (interaction, username) => run(
        () => nowPlayingEmbed(username, { member: interaction.member, user: interaction.user }),
        "Couldn't find that last.fm user. Double-check the username!"
    ),
});
