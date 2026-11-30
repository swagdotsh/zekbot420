const { prefixCommand, failure } = require('../../features/lastfmCommands');
const { playsEmbed, parseArtistArgs, run } = require('../../features/lastfm');

module.exports = prefixCommand({
    name: 'artistplays',
    aliases: ['ap'],
    parse: parseArtistArgs,
    missingUser: (prefix) => `Provide a last.fm username or link yours first. Example: \`${prefix}ap "Red Hot Chili Peppers" someUser\``,
    run: (message, username, parsed) => run(() => playsEmbed('artist', username, { artist: parsed.artist }), failure('artist plays')),
});
