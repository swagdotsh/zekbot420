const { prefixCommand, failure } = require('../../features/lastfmCommands');
const { coverEmbed, run } = require('../../features/lastfm');

module.exports = prefixCommand({
    name: 'cover',
    aliases: ['albumcover', 'art', 'acover', 'coverart'],
    parse: (args) => ({ username: args[0] }),
    missingUser: (prefix) => `Provide a last.fm username or link your account with \`${prefix}fm connect\`!`,
    run: (message, username) => run(() => coverEmbed(username), failure('the album cover')),
});
