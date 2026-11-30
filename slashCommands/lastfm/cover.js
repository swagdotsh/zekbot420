const { slashCommand, usernameOption, failure } = require('../../features/lastfmCommands');
const { coverEmbed, run } = require('../../features/lastfm');

module.exports = slashCommand({
    name: 'cover',
    description: 'Show the album cover for your last played track (last.fm)',
    options: (b) => b.addStringOption((opt) => usernameOption(opt).setDescription('last.fm username (optional if linked)')),
    missingUser: 'Provide a last.fm username or link your account with `/fm connect`.',
    run: (interaction, username) => run(() => coverEmbed(username), failure('the album cover')),
});
