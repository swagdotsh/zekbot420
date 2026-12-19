const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const github = require('../../social/github');
const twitter = require('../../social/twitter');
const instagram = require('../../social/instagram');
const roblox = require('../../social/roblox');
const sandbox = require('../../social/sandbox');
const steam = require('../../social/steam');
const minecraft = require('../../social/minecraft');
const twitch = require('../../social/twitch');
const reddit = require('../../social/reddit');
const { findLinks, renderLink, ALL_PLATFORMS, PLATFORM_NAMES: POST_PLATFORM_NAMES } = require('../../socialEmbeds');
const { fail } = require('../../ui');

const HANDLERS = {
    'github profile': (o) => github.profile(o.getString('user', true)),
    'github repository': (o) => github.repository(o.getString('repo', true)),
    twitter: (o) => twitter.profile(o.getString('user', true)),
    instagram: (o) => instagram.profile(o.getString('user', true)),
    roblox: (o) => roblox.lookup(o.getString('user', true)),
    'sandbox profile': (o) => sandbox.profile(o.getString('user', true)),
    'sandbox post': (o) => sandbox.post(o.getString('post', true)),
    steam: (o) => steam.profile(o.getString('user', true)),
    minecraft: (o) => minecraft.profile(o.getString('user', true)),
    twitch: (o) => twitch.profile(o.getString('user', true)),
    'reddit user': (o) => reddit.user(o.getString('user', true)),
    'reddit subreddit': (o, interaction) => reddit.subreddit(o.getString('subreddit', true), { nsfwAllowed: Boolean(interaction.channel?.nsfw) }),
};

const PLATFORM_NAMES = { github: 'GitHub', twitter: 'X', instagram: 'Instagram', roblox: 'Roblox', sandbox: 'sandbox', steam: 'Steam', minecraft: 'Minecraft', twitch: 'Twitch', reddit: 'Reddit' };
const KNOWN_ERRORS = [github.LookupError, sandbox.SandboxError, twitch.TwitchError, reddit.RedditError];

const userOption = (description) => (opt) => opt.setName('user').setDescription(description).setRequired(true).setMaxLength(100);

async function embed(interaction) {
    const raw = interaction.options.getString('link', true).trim().replace(/^<|>$/g, '');
    const [link] = findLinks(raw, ALL_PLATFORMS);
    if (!link) {
        return interaction.reply({ content: fail('That isn\'t an X, Instagram, TikTok or sandbox post link.'), flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ loadingText: `Fetching ${POST_PLATFORM_NAMES[link.type]} post...` });
    const canAttach = interaction.appPermissions?.has(PermissionFlagsBits.AttachFiles) ?? true;
    try {
        return await interaction.editReply(await renderLink(link, interaction.guild, canAttach));
    } catch (error) {
        console.warn(`[social] /social embed ${link.type} ${link.id}:`, error.message);
        return interaction.editReply(fail('Couldn\'t load that post. It may be private, deleted, or age-restricted.')).catch(() => {});
    }
}

module.exports = {
    cooldown: 4,
    data: new SlashCommandBuilder()
        .setName('social')
        .setDescription('Look up profiles on GitHub, X, Instagram, Steam, Twitch, Reddit and more')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addSubcommand((sub) => sub.setName('embed').setDescription('Show an X, Instagram, TikTok or sandbox post with its media')
            .addStringOption((opt) => opt.setName('link').setDescription('The post link').setRequired(true).setMaxLength(500)))
        .addSubcommandGroup((group) =>
            group.setName('github').setDescription('GitHub profiles and repositories')
                .addSubcommand((sub) => sub.setName('profile').setDescription('A GitHub user or organization')
                    .addStringOption(userOption('GitHub username or profile link')))
                .addSubcommand((sub) => sub.setName('repository').setDescription('A GitHub repository')
                    .addStringOption((opt) => opt.setName('repo').setDescription('owner/name or a GitHub link, like discordjs/discord.js').setRequired(true).setMaxLength(200))))
        .addSubcommand((sub) => sub.setName('twitter').setDescription('An X (Twitter) profile')
            .addStringOption(userOption('X username or profile link')))
        .addSubcommand((sub) => sub.setName('instagram').setDescription('An Instagram profile')
            .addStringOption(userOption('Instagram username or profile link')))
        .addSubcommand((sub) => sub.setName('roblox').setDescription('A Roblox profile and avatar')
            .addStringOption(userOption('Roblox username, user ID or profile link')))
        .addSubcommandGroup((group) =>
            group.setName('sandbox').setDescription('sandbox profiles and posts')
                .addSubcommand((sub) => sub.setName('profile').setDescription('A sandbox profile')
                    .addStringOption(userOption('sandbox username or profile link')))
                .addSubcommand((sub) => sub.setName('post').setDescription('A sandbox post')
                    .addStringOption((opt) => opt.setName('post').setDescription('Post link or number').setRequired(true).setMaxLength(200))))
        .addSubcommand((sub) => sub.setName('steam').setDescription('A Steam profile')
            .addStringOption(userOption('Steam custom URL name, SteamID64 or profile link')))
        .addSubcommand((sub) => sub.setName('minecraft').setDescription('A Minecraft Java account, skin and NameMC profile')
            .addStringOption(userOption('Minecraft username, UUID or NameMC link')))
        .addSubcommand((sub) => sub.setName('twitch').setDescription('A Twitch channel and whether it\'s live')
            .addStringOption(userOption('Twitch username or channel link')))
        .addSubcommandGroup((group) =>
            group.setName('reddit').setDescription('Reddit users and subreddits')
                .addSubcommand((sub) => sub.setName('user').setDescription('A Reddit user')
                    .addStringOption(userOption('Reddit username, like spez or u/spez')))
                .addSubcommand((sub) => sub.setName('subreddit').setDescription('A subreddit and what\'s hot in it')
                    .addStringOption((opt) => opt.setName('subreddit').setDescription('Subreddit name or link, like r/discordapp').setRequired(true).setMaxLength(100)))),

    async execute(interaction) {
        if (interaction.options.getSubcommand() === 'embed' && !interaction.options.getSubcommandGroup(false)) return embed(interaction);
        const group = interaction.options.getSubcommandGroup(false);
        const sub = interaction.options.getSubcommand();
        const key = group ? `${group} ${sub}` : sub;
        const handler = HANDLERS[key];
        if (!handler) return interaction.reply({ content: fail('That lookup isn\'t available.'), flags: MessageFlags.Ephemeral });

        await interaction.deferReply({ loadingText: `Looking that up on ${PLATFORM_NAMES[group ?? sub]}...` });
        try {
            const result = await handler(interaction.options, interaction);
            if (result.error) return interaction.editReply(fail(result.error));
            return interaction.editReply({ content: '', ...result });
        } catch (error) {
            if (KNOWN_ERRORS.some((type) => error instanceof type)) return interaction.editReply(fail(error.message));
            console.error(`[social] /social ${key} failed:`, error);
            return interaction.editReply(fail(`Couldn't reach ${PLATFORM_NAMES[group ?? sub]} right now. Try again in a moment.`));
        }
    },
};
