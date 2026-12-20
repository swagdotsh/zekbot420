const { prefixCommand } = require('../../features/lastfmCommands');
const { nowPlayingEmbed, run } = require('../../features/lastfm');

const linkLastfm = require('./linklastfm');
const disconnectFm = require('./disconnectfm');

const SUBCOMMANDS = new Map([
    ...['connect', 'login', 'link'].map((name) => [name, linkLastfm]),
    ...['disconnect', 'logout', 'unlink'].map((name) => [name, disconnectFm]),
]);

const nowPlaying = prefixCommand({
    name: 'nowplaying',
    aliases: ['np', 'fm', 'lastplayed'],
    parse: (args) => ({ username: args[0] }),
    missingUser: (prefix) => `Provide a last.fm username or link your account with \`${prefix}fm connect\`!`,
    run: (message, username) => run(
        () => nowPlayingEmbed(username, { member: message.member, user: message.author }),
        "Couldn't find that last.fm user. Double-check the username!"
    ),
});

module.exports = {
    ...nowPlaying,
    execute(message, args) {
        const sub = SUBCOMMANDS.get(args[0]?.toLowerCase());
        if (sub) return sub.execute(message, args.slice(1));
        const start = Date.now();
        const queued = start - message.createdTimestamp;
        const original = message.reply.bind(message);
        message.reply = (...replyArgs) => {
            const ready = Date.now() - start;
            return original(...replyArgs).finally(() => {
                console.log(`[np timing] total: beforeHandler=${queued}ms handler=${ready}ms send=${Date.now() - start - ready}ms userToReply=${Date.now() - message.createdTimestamp}ms`);
            });
        };
        return nowPlaying.execute(message, args);
    },
};
