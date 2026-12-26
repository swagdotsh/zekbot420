const { SlashCommandBuilder } = require('discord.js');
const { currentPrefix } = require('../prefix');
const lastfm = require('./lastfm');

const usernameOption = (opt) => opt.setName('username').setDescription('last.fm username, optional if linked').setRequired(false);
const everywhere = (builder) => builder.setIntegrationTypes(0, 1).setContexts(0, 1, 2);

function slashCommand({ name, description, options = (b) => b, missingUser, run }) {
    return {
        data: everywhere(options(new SlashCommandBuilder().setName(name).setDescription(description))),
        async execute(interaction) {
            await interaction.deferReply();
            const username = await lastfm.resolveUsername(interaction.options.getString('username'), interaction.user.id);
            if (!username) return interaction.editReply(missingUser);
            const result = await run(interaction, username);
            return interaction.editReply(result.error ?? result);
        },
    };
}

function prefixCommand({ name, aliases, parse, missingUser, run }) {
    return {
        name,
        aliases,
        async execute(message, args) {
            const parsed = parse(args);
            const username = await lastfm.resolveUsername(parsed.username, message.author.id);
            if (!username) return message.reply(missingUser(currentPrefix()));
            const result = await run(message, username, parsed, args);
            return message.reply(result.error ?? result);
        },
    };
}

const failure = (what) => `Couldn't fetch ${what} right now. Try again in a moment.`;

function topSlash(kind) {
    return slashCommand({
        name: `top${kind}s`,
        description: `Show a last.fm user's top ${kind}s`,
        options: (b) => b.addStringOption(usernameOption).addStringOption((opt) => opt
            .setName('period')
            .setDescription('Time period')
            .setRequired(false)
            .addChoices({ name: 'Week', value: 'week' }, { name: 'Month', value: 'month' }, { name: 'Year', value: 'year' })),
        missingUser: 'Provide a last.fm username or link yours first.',
        run: (interaction, username) => lastfm.run(() => lastfm.topEmbed(kind, username, interaction.options.getString('period') || 'week'), failure(`top ${kind}s`)),
    });
}

function topPrefix(kind, aliases, example) {
    const name = `top${kind}s`;
    return prefixCommand({
        name,
        aliases,
        parse: lastfm.parseTopArgs,
        missingUser: (prefix) => `Provide a last.fm username or link yours first. e.g. \`${prefix}${name} username week\` or \`${prefix}${example}\``,
        run: (message, username, parsed) => lastfm.run(() => lastfm.topEmbed(kind, username, parsed.periodKey ?? 'week'), failure(`top ${kind}s`)),
    });
}

function playsSlash(kind, article) {
    const label = kind[0].toUpperCase() + kind.slice(1);
    return slashCommand({
        name: `${kind}plays`,
        description: `Show your play count for ${article} ${kind} on last.fm`,
        options: (b) => b
            .addStringOption((opt) => opt.setName(kind).setDescription(`${label} name, optional to use your current/recent ${kind}`).setRequired(false))
            .addStringOption((opt) => opt.setName('artist').setDescription(`Artist name, required if ${kind} is provided`).setRequired(false))
            .addStringOption(usernameOption),
        missingUser: 'Provide a last.fm username or link yours with `/fm connect`.',
        run: (interaction, username) => {
            const name = interaction.options.getString(kind);
            const artist = interaction.options.getString('artist');
            if (Boolean(name) !== Boolean(artist)) {
                return { error: `Please provide both \`${kind}\` and \`artist\`, or neither to use your current/recent ${kind}.` };
            }
            return lastfm.run(() => lastfm.playsEmbed(kind, username, { artist, name }), failure(`${kind} plays`));
        },
    });
}

function playsPrefix(kind, alias, example) {
    const label = kind[0].toUpperCase() + kind.slice(1);
    return prefixCommand({
        name: `${kind}plays`,
        aliases: [alias],
        parse: (args) => lastfm.parseQuoted(args, 2) ?? { username: null, invalid: args.length > 0 },
        missingUser: (prefix) => `Provide a last.fm username or link yours first. Example: \`${prefix}${alias} ${example} someUser\``,
        run: (message, username, parsed) => {
            if (parsed.invalid) {
                const prefix = currentPrefix();
                return {
                    error: `For ${kind} plays, please use: \`${prefix}${alias} "${label} Name" "Artist Name" [username]\` (quotes required when there are spaces). ` +
                        `Or run \`${prefix}${alias}\` with no args to use your currently playing ${kind}.`,
                };
            }
            const [name, artist] = parsed.parts ?? [];
            return lastfm.run(() => lastfm.playsEmbed(kind, username, { artist, name }), failure(`${kind} plays`));
        },
    });
}

module.exports = { usernameOption, slashCommand, prefixCommand, failure, topSlash, topPrefix, playsSlash, playsPrefix };
