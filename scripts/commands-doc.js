const fs = require('fs');
const path = require('path');
const { slashCatalog } = require('../commandCatalog');

const OUT = path.join(__dirname, '..', 'COMMANDS.md');

const SECTIONS = [
    {
        title: 'Setting up the bot',
        intro: 'Features are turned on with `/setup <feature>` and off with `/disable <feature>`. Turning something off keeps its settings, so `/setup` brings it back the way it was.',
        commands: ['setup', 'disable', 'prefix'],
    },
    {
        title: 'Welcome, goodbye and boost messages',
        intro: 'Pick the channel with `/setup welcome`, `/setup goodbye` or `/setup boost`, then change the text, embed and image here. Placeholders like `{user}`, `{server}` and `{membercount_ordinal}` are filled in for each member; boost messages also have `{boostcount}` and `{boostlevel}`.',
        commands: ['welcome', 'goodbye', 'boost'],
    },
    {
        title: 'Booster perks',
        intro: 'Perk roles are given when someone boosts and taken back when the boost ends. Only roles the bot gave are taken back. Booster channels are hidden from everyone except Discord\'s Server Booster role.',
        commands: ['boostperks', 'boosterrole'],
    },
    {
        title: 'Reaction roles and color roles',
        intro: 'Roles with moderator permissions (Administrator, Manage Server, Ban Members and so on) can\'t be given out by reacting. Color roles are created right under the bot\'s highest role so the color shows, and the panel in the colors channel updates every time a color is added or removed. Members can only wear one color at a time.',
        commands: ['reactionrole', 'colorrole'],
    },
    {
        title: 'Community',
        intro: 'Streaks need a channel set with `/setup streaks`; a day runs midnight to midnight in each member\'s `/time timezone` (UTC if they haven\'t set one). Confessions need `/setup confessions`, and bump reminders `/setup bumpreminder`. Counting is off until `/setup counting`: members send the next number one at a time, milestones like 100 and every 1,000 are celebrated, and a wrong number or counting twice in a row starts over from 1.',
        commands: ['streak', 'counting', 'confess', 'confession', 'bumpreminder', 'level', 'birthday', 'giveaway', 'starboard', 'stickyroles', 'autoresponder', 'badge'],
    },
    {
        title: 'Remix',
        intro: 'Off until someone with Manage Server runs `/setup remix` or turns it on in the dashboard. In the channels it\'s set to talk in, the bot replies to some messages, answers when you mention it or reply to it, and can post on a timer. It learns from messages sent after it\'s turned on, or from past ones with `/remix study`, and mixes them with a Markov chain on the bot\'s own server. It needs 50 messages to start and keeps the last 5,000. Sometimes it captions an image or GIF sent in those channels instead, if the bot has esmBot set up and `Attach Files`, and `/remix image` does it right away. It also learns which emojis people use, and reacts to some messages with them once it has seen 10 messages with emojis; set how often with `react_chance` in `/setup remix`, or 0 to turn it off. Deleting a message makes it forget that message, `/remix optout` stops it learning from you, and turning it off forgets everything.',
        commands: ['remix'],
    },
    {
        title: 'Server stats',
        intro: 'Messages, voice time, reactions, joins and leaves are counted from the moment the bot is updated, so stats fill in over time. Days are in UTC, the last 120 days are kept, bots aren\'t counted, and AFK channel time doesn\'t count as voice time.',
        commands: ['stats', 'seen', 'oldest', 'youngest'],
    },
    {
        title: 'Moderation',
        commands: ['warn', 'timeout', 'jail', 'ban', 'reactionmute', 'snipe', 'react', 'vc', 'punishmessage', 'appeals'],
    },
    {
        title: 'Tickets',
        intro: 'When a ticket closes, its transcript goes to the log channel as an HTML page, a `.txt` file, or both, and the person who opened it gets a copy unless that\'s turned off. Change both with `/ticket config`.',
        commands: ['ticket'],
    },
    {
        title: 'Server protection',
        intro: 'Anti-nuke, role caps and role guards read the audit log, so the bot needs `View Audit Log`, and its role has to be above the roles and people it acts on. The server owner is never punished, and only the owner can choose who anti-nuke trusts. Link filtering uses Discord\'s own AutoMod, so it keeps working while the bot is offline.',
        commands: ['antinuke', 'automod', 'rolecap', 'roleguard'],
    },
    {
        title: 'last.fm',
        intro: 'Link your account once with `/fm connect`. Artist charts and artist pictures use Spotify artist photos when the bot has Spotify keys.',
        commands: ['fm'],
    },
    {
        title: 'Music',
        intro: 'Shazam finds the song in a video or audio file and replies with Apple Music and Spotify links above the result. Long videos are sampled at a few points, so the song doesn\'t need to start at the beginning.',
        commands: ['shazam', 'Shazam', 'metadata'],
    },
    {
        title: 'Movies and TV',
        intro: 'Start typing a title and pick it from the list. Data comes from TMDB.',
        commands: ['movie', 'show'],
    },
    {
        title: 'Social profiles',
        intro: 'Steam and Minecraft lookups work out of the box. Twitch needs `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET`, and Reddit needs `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET`, in the bot\'s `.env`.',
        commands: ['social'],
    },
    {
        title: 'Creator alerts',
        intro: 'Posts in a channel when someone goes live on Twitch or YouTube, or posts a YouTube video (Shorts aren\'t included) or SoundCloud track. Twitch is checked every minute, YouTube every 5 and SoundCloud every 15, but YouTube\'s feeds can be about 15 minutes behind. Each server can have up to 25 alerts, and each one can have its own message, set with `/alerts message` or in the dashboard. Placeholders like `{creator}`, `{title}` and `{link}` are filled in (`{category}` is the Twitch category or SoundCloud genre); the role is pinged at the start unless the message has `{role}` somewhere else. Twitch needs `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` in the bot\'s `.env`, and YouTube streams need `YOUTUBE_API_KEY`. YouTube videos and SoundCloud work without a key, but SoundCloud needs `yt-dlp`.',
        commands: ['alerts'],
    },
    {
        title: 'Video downloads',
        intro: 'Off until someone with Manage Server runs `/setup downloads` or turns it on in the dashboard. Works for YouTube, TikTok, X and most other video sites, up to 4 minutes; videos too big for the server\'s upload limit are compressed.',
        commands: ['download'],
    },
    {
        title: 'Images',
        intro: 'Image effects are powered by [esmBot](https://github.com/esmBot/esmBot) (MIT, see `esmBot/LICENSE`). With no image or link, the bot uses the latest image in the channel. Some effects use `text` (put a comma between top and bottom text), `amount`, `font` or `option`; the effect list shows which.',
        commands: ['image', 'compress', 'ocr', 'Read Text'],
    },
    {
        title: 'Transcribing',
        intro: 'Speech is turned into text on the bot\'s own server with Whisper, so nothing is sent anywhere. The first transcription after a restart downloads the model (about 80 MB) and takes a little longer. Files can be up to 10 minutes long.',
        commands: ['transcribe', 'Transcribe'],
    },
    {
        title: 'Games',
        commands: ['game', 'juul', 'choose'],
    },
    {
        title: 'Roleplay and family',
        intro: 'GIFs come from [nekos.best](https://nekos.best). Families are shared across every server, like on MarriageBot: you can have one partner, and each person has one parent (their partner counts as a parent too).',
        commands: ['roleplay', 'emote', 'family'],
    },
    {
        title: 'Tools',
        intro: 'Right-click a user and pick **Apps** for their avatar, server avatar, banner, profile info, or what they\'re playing on last.fm.',
        commands: ['time', 'translate', 'emoji', 'user', 'Avatar', 'Server Avatar', 'Banner', 'User Info', 'Now Playing', 'alias', 'bot', 'fortnite'],
    },
];

const PREFIX = [
    ['`,fm`', 'What you\'re playing on last.fm. `,fm connect` and `,fm disconnect` link and unlink your account.'],
    ['`,am` / `,spotify`', 'Link the song you\'re playing on last.fm on Apple Music or Spotify. Also `,am @user` or `,am <last.fm name>`.'],
    ['`,shazam`', 'Find the song in an attached video or audio file, or in the message you reply to.'],
    ['`,movie <title>` / `,show <title>`', 'Look up a movie or TV show (also `,film`, `,tv` and `,series`).'],
    ['`,seen @user`', 'When someone last sent a message or was in voice here.'],
    ['`,oldest` / `,youngest`', 'The oldest and newest Discord accounts in the server. Add a number to show more.'],
    ['`,userinfo @user`', 'Account age, join date, roles and more (also `,ui` and `,whois`).'],
    ['`,honeytrap setup`', 'Make a honeypot channel that bans compromised accounts when they post in it (also `,trap`). `,honeytrap remove` turns it off and `,honeytrap stats` shows how many it caught.'],
    ['`,choose a, b`', 'Pick one for you. Split choices with commas, `|` or "or".'],
    ['`,compress` / `,ocr` / `,transcribe`', 'Work on an attached file, the message you reply to, a link, or the last image or video in the channel.'],
    ['`,vcinfo`', 'Who owns your VoiceMaster VC and how it\'s set up.'],
    ['`,hug @user`', 'Every `/roleplay` action and `/emote` feeling works as a prefix command, like `,kiss`, `,pat` or `,cry`. Kicking is `,kickrp`.'],
    ['`,marry @user`', 'Also `,divorce`, `,adopt`, `,disown`, `,runaway`, `,partner` and `,tree`.'],
    ['`,alias add <name> <command>`', 'Your own shortcut, like `,alias add np fm`. Then `,np` runs `,fm`.'],
];

const RENAMED = [
    ['/nowplaying', '/fm np'], ['/connectfm', '/fm connect'], ['/disconnectfm', '/fm disconnect'], ['/fmprofile', '/fm profile'],
    ['/cover', '/fm cover'], ['/chart', '/fm chart'], ['/topartists, /topalbums, /toptracks', '/fm topartists, /fm topalbums, /fm toptracks'],
    ['/albumplays, /trackplays', '/fm albumplays, /fm trackplays'], ['/rank, /leaderboard', '/level rank, /level leaderboard'],
    ['/warn, /unwarn, /warnings', '/warn add, /warn remove, /warn list'], ['/timeout, /untimeout', '/timeout add, /timeout remove'],
    ['/jail, /unjail', '/jail add, /jail remove'], ['/ban, /unban', '/ban add, /ban remove'],
    ['/reactionmute, /unreactionmute', '/reactionmute add, /reactionmute remove'], ['/snipe, /rs, /clearsnipe', '/snipe message, /snipe reaction, /snipe clear'],
    ['/react, /removereact, /removeallreacts', '/react add, /react remove, /react clear'], ['/addemoji, /fetchemoji', '/emoji add, /emoji fetch'],
    ['/avatar, /banner, /serveravatar, /serverbanner', '/user avatar, /user banner, /user serveravatar, /user serverbanner'],
    ['/donate, /info, /ping, /status, /uptime', '/bot donate, /bot info, /bot ping, /bot status, /bot uptime'],
    ['/lvc, /sl, /rmvc, /kvc, /dvc, /vcban', '/vc lock, /vc limit, /vc rename, /vc kick, /vc delete, /vc ban'],
    ['/convert time, /set timezone, /helptz', '/time convert, /time timezone, /time zones'], ['/remindme, /settimer', '/time remind, /time timer'],
    ['/translate, /badtranslate', '/translate text, /translate bad'], ['/fnstats, /itemshop', '/fortnite stats, /fortnite shop'],
    ['/rps, /tictactoe, /akinator, /flags', '/game rps, /game tictactoe, /game akinator, /game flags'],
    ['/roblox', '/social roblox'],
];

const WHERE = { anywhere: 'Works anywhere, including DMs and servers without the bot', servers: 'Works in servers', 'servers and DMs': 'Works in servers and DMs with the bot' };

const md = (text) => String(text ?? '').replace(/\|/g, '\\|');

function renderCommand(entry) {
    const lines = [`#### \`${entry.usage}\``, '', md(entry.description)];
    if (entry.options.length) {
        lines.push('');
        for (const o of entry.options) {
            const extra = [o.required ? 'required' : 'optional', o.type, o.autocomplete ? 'suggests as you type' : null, o.choices ? `one of: ${o.choices.join(', ')}` : null]
                .filter(Boolean).join(', ');
            lines.push(`- \`${o.name}\` (${extra}): ${md(o.description)}`);
        }
    }
    const meta = [];
    if (entry.permissions.length) meta.push(`Needs ${entry.permissions.join(' and ')}`);
    meta.push(WHERE[entry.where] ?? entry.where);
    lines.push('', `<sub>${meta.join(' - ')}</sub>`, '');
    return lines.join('\n');
}

function build() {
    const catalog = new Map(slashCatalog().map((c) => [c.name, c]));
    const used = new Set();
    const out = [
        '# zekbot420 commands',
        '',
        'Every slash command added on the `features/new-commands` branch, grouped by feature, plus the new prefix commands and a list of commands that moved to a new name. Generated from the command definitions with `npm run docs:commands`.',
        '',
        '## Contents',
        '',
        ...SECTIONS.map((s) => `- [${s.title}](#${s.title.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')})`),
        '- [Prefix commands](#prefix-commands)',
        '- [Renamed commands](#renamed-commands)',
        '',
    ];

    for (const section of SECTIONS) {
        out.push(`## ${section.title}`, '');
        if (section.intro) out.push(section.intro, '');
        for (const name of section.commands) {
            const command = catalog.get(name);
            if (!command) throw new Error(`COMMANDS.md lists /${name}, which doesn't exist.`);
            used.add(name);
            if (command.kind !== 'slash') {
                out.push(`#### ${command.name} (${command.kind})`, '', command.description, '', `<sub>${WHERE[command.where] ?? command.where}</sub>`, '');
                continue;
            }
            out.push(`### /${command.name}`, '', md(command.description), '');
            for (const entry of command.commands) out.push(renderCommand(entry));
        }
    }

    out.push('## Prefix commands', '', 'The default prefix is `,`; each server can change it with `/prefix set`.', '', '| Command | What it does |', '| --- | --- |');
    for (const [usage, what] of PREFIX) out.push(`| ${usage} | ${what} |`);
    out.push('', '## Renamed commands', '', 'These commands still work the same way under their new names.', '', '| Old | New |', '| --- | --- |');
    for (const [before, after] of RENAMED) out.push(`| \`${before}\` | \`${after}\` |`);
    out.push('');

    const missing = [...catalog.keys()].filter((name) => !used.has(name));
    return { text: out.join('\n'), missing };
}

const { text, missing } = build();
fs.writeFileSync(OUT, text);
console.log(`Wrote ${path.relative(process.cwd(), OUT)} (${text.split('\n').length} lines).`);
if (missing.length) console.log(`Not in COMMANDS.md (older commands): ${missing.map((n) => `/${n}`).join(', ')}`);
