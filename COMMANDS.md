# zekbot420 commands

Every slash command added on the `features/new-commands` branch, grouped by feature, plus the new prefix commands and a list of commands that moved to a new name. Generated from the command definitions with `npm run docs:commands`.

## Contents

- [Setting up the bot](#setting-up-the-bot)
- [Welcome, goodbye and boost messages](#welcome-goodbye-and-boost-messages)
- [Booster perks](#booster-perks)
- [Reaction roles and color roles](#reaction-roles-and-color-roles)
- [Community](#community)
- [Remix](#remix)
- [Server stats](#server-stats)
- [Moderation](#moderation)
- [Tickets](#tickets)
- [Server protection](#server-protection)
- [last.fm](#lastfm)
- [Music](#music)
- [Movies and TV](#movies-and-tv)
- [Social profiles](#social-profiles)
- [Creator alerts](#creator-alerts)
- [Video downloads](#video-downloads)
- [Images](#images)
- [Transcribing](#transcribing)
- [Games](#games)
- [Roleplay and family](#roleplay-and-family)
- [Tools](#tools)
- [Prefix commands](#prefix-commands)
- [Renamed commands](#renamed-commands)

## Setting up the bot

Features are turned on with `/setup <feature>` and off with `/disable <feature>`. Turning something off keeps its settings, so `/setup` brings it back the way it was.

### /setup

Turn on and configure zekbot420 features

#### `/setup birthdays`

Set up the birthday system for this server

<sub>Needs Manage Server and Manage Roles - Works in servers</sub>

#### `/setup boost`

Set the channel where a thank-you message is sent when someone boosts

- `channel` (required, channel): Channel to send boost messages in

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup bumpreminder`

Remind the server to bump on DISBOARD (and other listing bots) when the cooldown ends

- `channel` (optional, channel): Where reminders go (default: the channel the bump happened in)
- `role` (optional, role): Role to ping when it's time to bump

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup colorroles`

Pick the channel for the color role panel (or let me create #colors)

- `channel` (optional, channel): Where the color panel goes (default: I create #colors)

<sub>Needs Manage Roles - Works in servers</sub>

#### `/setup confessions`

Let members post anonymous confessions in a channel

- `channel` (required, channel): The channel confessions are posted in

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup downloads`

Let members download videos from links with /download

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup goodbye`

Set the channel where a message is sent when a member leaves

- `channel` (required, channel): Channel to send goodbye messages in

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup jail`

Set up the jail system

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup leveling`

Configure the leveling system

- `channel` (required, channel): The channel for level-up announcements
- `xp_min` (required, whole number): Minimum XP per message, from 5 to 44
- `xp_max` (required, whole number): Maximum XP per message, from 6 to 45
- `leaderboard` (required, true/false): Whether the leaderboard should be enabled

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup modlog`

Set the channel where moderation logs are sent

- `channel` (required, channel): The channel to send modlog messages to

<sub>Needs Administrator - Works in servers</sub>

#### `/setup counting`

Turn on a channel where members count up from 1 together

- `channel` (optional, channel): Where members count (default: #counting, which I make if needed)
- `allow_repeats` (optional, true/false): Let the same person count twice in a row (default: off)

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup reactionmute`

Set up reaction mute

<sub>Needs Manage Roles - Works in servers</sub>

#### `/setup remix`

Let me learn how this server talks and join in with made-up messages

- `channel` (optional, channel): Where I talk (pick more in the dashboard)
- `reply_chance` (optional, whole number): Percent of messages there I reply to (default: 10, 0 = none)
- `react_chance` (optional, whole number): Percent of messages there I react to with emojis people use here (default: 5, 0 = none)
- `every_minutes` (optional, whole number): Also post on my own every this many minutes, 5 or more (0 = never, the default)
- `reply_back` (optional, true/false): Always answer when someone mentions me or replies to one of my remixes (default: on)
- `images` (optional, true/false): Sometimes caption an image or GIF sent here instead of only talking (default: on)
- `learn_from` (optional, channel): Only learn from this channel (pick more in the dashboard)
- `learn_everywhere` (optional, true/false): Learn from every channel @everyone can see, except age-restricted ones (the default)

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup socialembeds`

Reply to X, Instagram, TikTok and sandbox links with the post text, photos and videos

- `trigger` (optional, text, one of: Only when called, like "zekbot <link>", Every X, Instagram, TikTok and sandbox link): When to embed (default: only when called)
- `x` (optional, true/false): Embed X/Twitter links (default: on)
- `instagram` (optional, true/false): Embed Instagram links (default: on)
- `tiktok` (optional, true/false): Embed TikTok links (default: on)
- `sandbox` (optional, true/false): Embed sandbox links (default: on)
- `hide_original` (optional, true/false): Hide Discord's own link preview (needs Manage Messages)

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup starboard`

Set the channel where starred messages appear

- `channel` (required, channel): The starboard channel

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup streaks`

Announce daily message streaks in a channel

- `channel` (required, channel): Where "🔥 X day streak" messages go
- `min_days` (optional, whole number): Only announce streaks this long or longer (default: 2)

<sub>Needs Manage Server - Works in servers</sub>

#### `/setup voicemaster`

Set up VoiceMaster in a category

- `category` (required, channel): Category where the Join to Create VC should be created

<sub>Needs Administrator - Works in servers</sub>

#### `/setup welcome`

Set the channel where new members are welcomed

- `channel` (required, channel): Channel to send welcome messages in

<sub>Needs Manage Server - Works in servers</sub>

### /disable

Turn off zekbot420 features

#### `/disable boost`

Stop sending boost messages (your custom message and booster perks are kept)

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable bumpreminder`

Stop bump reminders

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable colorroles`

Delete the color panel (the color roles and list are kept)

<sub>Needs Manage Roles - Works in servers</sub>

#### `/disable confessions`

Stop accepting anonymous confessions (numbering and bans are kept)

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable downloads`

Stop members downloading videos with /download

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable goodbye`

Stop sending goodbye messages (your custom message is kept)

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable jail`

Remove the jail role, channel and settings

- `confirm` (required, true/false): Confirm that you want to remove the jail role/channel/config

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable modlog`

Stop sending moderation logs

<sub>Needs Administrator - Works in servers</sub>

#### `/disable reactionmute`

Turn off reaction mute and remove its role or reaction block

<sub>Needs Manage Roles - Works in servers</sub>

#### `/disable counting`

Turn off the counting channel (the record is kept)

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable remix`

Stop learning from messages and forget everything learned so far

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable socialembeds`

Stop replying to X, Instagram, TikTok and sandbox links

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable streaks`

Stop tracking and announcing message streaks (streaks so far are kept)

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable starboard`

Turn off the starboard and delete its settings

<sub>Needs Manage Server - Works in servers</sub>

#### `/disable voicemaster`

Remove the Join to Create channel and VoiceMaster settings

- `confirm` (required, true/false): Confirm that you want to delete the Join to Create VC and saved config

<sub>Needs Administrator - Works in servers</sub>

#### `/disable welcome`

Stop sending welcome messages (your custom message is kept)

<sub>Needs Manage Server - Works in servers</sub>

### /prefix

View or change the prefix for message commands

#### `/prefix view`

Show the current prefix

<sub>Works in servers</sub>

#### `/prefix set`

Change the prefix (needs Manage Server)

- `prefix` (required, text): New prefix, 1-5 characters with no spaces

<sub>Works in servers</sub>

#### `/prefix reset`

Go back to the default prefix (,)

<sub>Works in servers</sub>

## Welcome, goodbye and boost messages

Pick the channel with `/setup welcome`, `/setup goodbye` or `/setup boost`, then change the text, embed and image here. Placeholders like `{user}`, `{server}` and `{membercount_ordinal}` are filled in for each member; boost messages also have `{boostcount}` and `{boostlevel}`.

### /welcome

Customize the welcome message for new members

#### `/welcome edit`

Edit the welcome text, embed title, description, footer and color

<sub>Needs Manage Server - Works in servers</sub>

#### `/welcome style`

Change how the welcome message looks

- `embed` (optional, true/false): Show the embed (off = text message only)
- `avatar` (optional, true/false): Show the member's avatar in the embed
- `image` (optional, text): Big image/GIF link at the bottom of the embed, or "none" to remove

<sub>Needs Manage Server - Works in servers</sub>

#### `/welcome test`

Preview the welcome message

<sub>Needs Manage Server - Works in servers</sub>

#### `/welcome placeholders`

List the placeholders you can use

<sub>Needs Manage Server - Works in servers</sub>

#### `/welcome reset`

Reset the welcome message to the default

<sub>Needs Manage Server - Works in servers</sub>

### /goodbye

Customize the message sent when a member leaves

#### `/goodbye edit`

Edit the goodbye text, embed title, description, footer and color

<sub>Needs Manage Server - Works in servers</sub>

#### `/goodbye style`

Change how the goodbye message looks

- `embed` (optional, true/false): Show the embed (off = text message only)
- `avatar` (optional, true/false): Show the member's avatar in the embed
- `image` (optional, text): Big image/GIF link at the bottom of the embed, or "none" to remove

<sub>Needs Manage Server - Works in servers</sub>

#### `/goodbye test`

Preview the goodbye message

<sub>Needs Manage Server - Works in servers</sub>

#### `/goodbye placeholders`

List the placeholders you can use

<sub>Needs Manage Server - Works in servers</sub>

#### `/goodbye reset`

Reset the goodbye message to the default

<sub>Needs Manage Server - Works in servers</sub>

### /boost

Customize the message sent when someone boosts the server

#### `/boost edit`

Edit the boost text, embed title, description, footer and color

<sub>Needs Manage Server - Works in servers</sub>

#### `/boost style`

Change how the boost message looks

- `embed` (optional, true/false): Show the embed (off = text message only)
- `avatar` (optional, true/false): Show the member's avatar in the embed
- `image` (optional, text): Big image/GIF link at the bottom of the embed, or "none" to remove

<sub>Needs Manage Server - Works in servers</sub>

#### `/boost test`

Preview the boost message

<sub>Needs Manage Server - Works in servers</sub>

#### `/boost placeholders`

List the placeholders you can use

<sub>Needs Manage Server - Works in servers</sub>

#### `/boost reset`

Reset the boost message to the default

<sub>Needs Manage Server - Works in servers</sub>

## Booster perks

Perk roles are given when someone boosts and taken back when the boost ends. Only roles the bot gave are taken back. Booster channels are hidden from everyone except Discord's Server Booster role.

### /boostperks

Roles and channels for server boosters

#### `/boostperks role add`

Give boosters a role while they boost

- `role` (required, role): The perk role

<sub>Needs Manage Server - Works in servers</sub>

#### `/boostperks role remove`

Stop giving boosters a role

- `role` (required, role): The perk role
- `take_back` (optional, true/false): Take it from boosters who got it (default: yes)

<sub>Needs Manage Server - Works in servers</sub>

#### `/boostperks channel add`

Make a channel booster-only, or create a new one

- `channel` (optional, channel): Existing channel to make booster-only
- `name` (optional, text): Or: name for a new booster-only text channel

<sub>Needs Manage Server - Works in servers</sub>

#### `/boostperks channel remove`

Stop making a channel booster-only

- `channel` (required, channel): The booster channel
- `make_public` (optional, true/false): Let everyone see it again (default: yes)

<sub>Needs Manage Server - Works in servers</sub>

#### `/boostperks list`

Show the booster perks

<sub>Needs Manage Server - Works in servers</sub>

### /boosterrole

Boosters can make their own role with a name, color and icon

#### `/boosterrole create`

Make your booster role

- `name` (required, text): The role's name
- `color` (optional, text): A hex color like #ff66cc

<sub>Works in servers</sub>

#### `/boosterrole name`

Rename your booster role

- `name` (required, text): The new name

<sub>Works in servers</sub>

#### `/boosterrole color`

Change your booster role's color

- `color` (required, text): A hex color like #ff66cc, or "none"

<sub>Works in servers</sub>

#### `/boosterrole icon`

Give your booster role an icon (needs boost level 2)

- `emoji` (optional, text): An emoji, or a custom emoji
- `image` (optional, file): Or an image, up to 256 KB

<sub>Works in servers</sub>

#### `/boosterrole delete`

Delete your booster role

<sub>Works in servers</sub>

#### `/boosterrole setup`

Turn booster roles on (Manage Roles)

- `above` (optional, role): Put new booster roles right above this role (default: right below mine)

<sub>Works in servers</sub>

#### `/boosterrole disable`

Turn booster roles off (Manage Roles)

- `delete_roles` (optional, true/false): Delete every booster role too (default: no)

<sub>Works in servers</sub>

#### `/boosterrole remove`

Delete someone's booster role (Manage Roles)

- `user` (required, user): Whose role

<sub>Works in servers</sub>

#### `/boosterrole list`

See every booster role (Manage Roles)

<sub>Works in servers</sub>

## Reaction roles and color roles

Roles with moderator permissions (Administrator, Manage Server, Ban Members and so on) can't be given out by reacting. Color roles are created right under the bot's highest role so the color shows, and the panel in the colors channel updates every time a color is added or removed. Members can only wear one color at a time.

### /reactionrole

Let members get roles by reacting to a message

#### `/reactionrole post`

Post a reaction role panel that lists its roles

- `title` (required, text): Panel title, like "Pick your pronouns"
- `description` (optional, text): Text above the roles (use \n for a new line)
- `channel` (optional, channel): Where to post it (default: here)
- `unique` (optional, true/false): Members can only have one role from this panel (default: no)

<sub>Needs Manage Roles - Works in servers</sub>

#### `/reactionrole add`

Give a role when someone reacts to a message with an emoji

- `message` (required, text): Message link, or a message ID from this channel
- `emoji` (required, text): The emoji to react with
- `role` (required, role): The role to give
- `unique` (optional, true/false): Members can only have one role from this message

<sub>Needs Manage Roles - Works in servers</sub>

#### `/reactionrole remove`

Remove one reaction role from a message

- `message` (required, text): Message link, or a message ID from this channel
- `emoji` (required, text): The emoji to react with

<sub>Needs Manage Roles - Works in servers</sub>

#### `/reactionrole clear`

Remove every reaction role from a message (deletes bot panels)

- `message` (required, text): Message link, or a message ID from this channel

<sub>Needs Manage Roles - Works in servers</sub>

#### `/reactionrole list`

Show every reaction role in this server

<sub>Needs Manage Roles - Works in servers</sub>

### /colorrole

Name color roles members pick by reacting

#### `/colorrole add`

Create a color role and add it to the color panel

- `name` (required, text): Role name, like "Pink"
- `color` (required, text): Hex code like #ff66cc, or a color name like pink
- `emoji` (optional, text): Emoji to react with (default: I pick one close to the color)

<sub>Needs Manage Roles - Works in servers</sub>

#### `/colorrole remove`

Take a color off the panel

- `role` (required, role): The color role
- `delete_role` (optional, true/false): Delete the role too (default: yes)

<sub>Needs Manage Roles - Works in servers</sub>

#### `/colorrole list`

Show the color roles

<sub>Needs Manage Roles - Works in servers</sub>

#### `/colorrole refresh`

Repost or fix the color panel

<sub>Needs Manage Roles - Works in servers</sub>

## Community

Streaks need a channel set with `/setup streaks`; a day runs midnight to midnight in each member's `/time timezone` (UTC if they haven't set one). Confessions need `/setup confessions`, and bump reminders `/setup bumpreminder`. Counting is off until `/setup counting`: members send the next number one at a time, milestones like 100 and every 1,000 are celebrated, and a wrong number or counting twice in a row starts over from 1.

### /streak

Daily message streaks: send a message every day to keep yours going

#### `/streak view`

See your streak or someone else's

- `user` (optional, user): Whose streak to see (default: yours)

<sub>Works in servers</sub>

#### `/streak leaderboard`

The longest streaks going right now

<sub>Works in servers</sub>

### /counting

See the next number, the server record and the counting rules

#### `/counting`

See the next number, the server record and the counting rules

<sub>Works in servers</sub>

### /confess

Post an anonymous confession

#### `/confess`

Post an anonymous confession

- `confession` (required, text): What you want to confess (nobody will see your name)
- `image` (optional, file): Optional image to include

<sub>Works in servers</sub>

### /confession

Moderate anonymous confessions

#### `/confession ban`

Stop the author of a confession from confessing (stays anonymous)

- `number` (required, text): Confession number, like 12, or a reply ID like r5

<sub>Needs Manage Messages - Works in servers</sub>

#### `/confession unban`

Let the author of a confession confess again

- `number` (required, text): Confession number, like 12, or a reply ID like r5

<sub>Needs Manage Messages - Works in servers</sub>

### /bumpreminder

Bump reminders for server listing bots like DISBOARD

#### `/bumpreminder status`

Show when each bot can be bumped next

<sub>Needs Manage Server - Works in servers</sub>

#### `/bumpreminder addbot`

Track another listing bot's /bump (DISBOARD is built in)

- `bot` (required, user): The listing bot
- `hours` (required, number): Its bump cooldown in hours, like 2 or 24

<sub>Needs Manage Server - Works in servers</sub>

#### `/bumpreminder removebot`

Stop tracking a listing bot you added

- `bot` (required, user): The listing bot

<sub>Needs Manage Server - Works in servers</sub>

#### `/bumpreminder message`

Change the reminder text ({bot} and {command} are filled in)

- `text` (required, text): Reminder text, or "default" to reset

<sub>Needs Manage Server - Works in servers</sub>

### /level

Levels: your rank, the leaderboard and leveling settings

#### `/level rank`

Show your or another user's rank

- `user` (optional, user): The user to check

<sub>Works in servers</sub>

#### `/level leaderboard`

Show the server XP leaderboard

<sub>Works in servers</sub>

#### `/level channel`

Set the channel for level-up announcements

- `channel` (required, channel): The channel where level-up announcements should be sent

<sub>Needs Manage Server - Works in servers</sub>

#### `/level role set`

Set a role to be assigned at a specific level

- `level` (required, whole number): The level required for this role
- `role` (required, role): The role to assign at this level

<sub>Needs Manage Server - Works in servers</sub>

#### `/level role remove`

Stop giving a role at a specific level

- `level` (required, whole number): The level to remove the role from

<sub>Needs Manage Server - Works in servers</sub>

#### `/level role list`

List configured level roles

<sub>Needs Manage Server - Works in servers</sub>

### /birthday

Set, remove or view birthdays

#### `/birthday set`

Set your birthday for this server

- `date` (required, text): Your birthday, like 04/20 or 04/20/2004
- `timezone` (required, text): Your GMT timezone, like GMT-5, GMT+1, -8, or +05:30

<sub>Works in servers</sub>

#### `/birthday remove`

Remove your birthday from this server

<sub>Works in servers</sub>

#### `/birthday list`

View server birthdays or a specific user's birthday

- `user` (optional, user): User to check birthday for

<sub>Works in servers</sub>

### /giveaway

Start, end or delete giveaways

#### `/giveaway start`

Start a giveaway

- `duration` (required, text): Duration of the giveaway, e.g. 10m, 2h, 1d
- `dm_winner` (required, true/false): Whether to DM the winner
- `channel` (required, channel): Channel to post the giveaway in
- `title` (required, text): Giveaway title/prize

<sub>Needs Moderate Members - Works in servers</sub>

#### `/giveaway end`

End a giveaway early and pick a winner

- `giveaway_id` (required, whole number): The giveaway ID

<sub>Needs Moderate Members - Works in servers</sub>

#### `/giveaway delete`

Delete/cancel an active giveaway

- `giveaway_id` (required, whole number): The giveaway ID

<sub>Needs Moderate Members - Works in servers</sub>

### /starboard

Change starboard settings

#### `/starboard threshold`

Set how many stars a message needs for starboard

- `stars` (required, whole number): Number of stars required, from 1 to 1000

<sub>Needs Manage Server - Works in servers</sub>

#### `/starboard emoji`

Set the emoji that counts toward the starboard

- `emoji` (required, text): A standard emoji or custom emoji such as <:star:123>

<sub>Needs Manage Server - Works in servers</sub>

#### `/starboard selfstar`

Choose whether users can star their own messages

- `enabled` (required, true/false): Whether self-stars count toward starboard

<sub>Needs Manage Server - Works in servers</sub>

### /stickyroles

Roles that members get back when they rejoin

#### `/stickyroles mode`

Turn sticky roles on or off, or view the status

- `action` (required, text, one of: Enable, Disable, View Status): Enable or disable sticky roles

<sub>Needs Manage Server - Works in servers</sub>

#### `/stickyroles add`

Add a sticky role

- `role` (required, role): The role to mark as sticky

<sub>Needs Manage Server - Works in servers</sub>

#### `/stickyroles remove`

Remove a sticky role

- `role` (required, role): The role to remove from sticky roles

<sub>Needs Manage Server - Works in servers</sub>

#### `/stickyroles user add`

Add a sticky role to a user

- `user` (required, user): The user to add sticky role to
- `role` (required, role): The role to add as sticky

<sub>Needs Manage Server - Works in servers</sub>

#### `/stickyroles user remove`

Remove a sticky role from a user

- `user` (required, user): The user to remove sticky role from
- `role` (required, role): The role to remove from sticky

<sub>Needs Manage Server - Works in servers</sub>

### /autoresponder

Reply automatically when someone says something

#### `/autoresponder add`

Add or replace an auto response

- `trigger` (required, text): What sets it off (not case sensitive)
- `response` (optional, text): What I say. {user} {username} {displayname} {server} {channel} {membercount}
- `match` (optional, text, one of: Message is exactly the trigger, Message contains the trigger, Message starts with the trigger, Message has the word the trigger): How the message has to match (default: contains)
- `react` (optional, text): Also react with this emoji
- `reply` (optional, true/false): Reply to the message instead of just sending (default: yes)
- `delete` (optional, true/false): Delete the message that set it off (default: no)
- `channel` (optional, channel): Only respond in this channel or category

<sub>Needs Manage Server - Works in servers</sub>

#### `/autoresponder remove`

Remove an auto response

- `trigger` (required, text, suggests as you type): The trigger to remove

<sub>Needs Manage Server - Works in servers</sub>

#### `/autoresponder list`

See every auto response

<sub>Needs Manage Server - Works in servers</sub>

#### `/autoresponder clear`

Remove every auto response

<sub>Needs Manage Server - Works in servers</sub>

### /badge

Give a role to members who wear the server tag or rep the server in their status

#### `/badge setup`

Pick the role to give out

- `role` (required, role): The badge role
- `server_tag` (optional, true/false): Give it to people wearing this server's tag (default: on)
- `log_channel` (optional, channel): Post when the role is given or taken

<sub>Needs Manage Roles - Works in servers</sub>

#### `/badge addtext`

Give the role to people with this text in their custom status

- `text` (required, text): Like your vanity link, such as /myserver or discord.gg/myserver

<sub>Needs Manage Roles - Works in servers</sub>

#### `/badge removetext`

Stop looking for some status text

- `text` (required, text, suggests as you type): The text to stop looking for

<sub>Needs Manage Roles - Works in servers</sub>

#### `/badge sync`

Check everyone now instead of waiting

<sub>Needs Manage Roles - Works in servers</sub>

#### `/badge settings`

See how badges are set up

<sub>Needs Manage Roles - Works in servers</sub>

#### `/badge disable`

Stop giving out the badge role

- `take_back` (optional, true/false): Take the role back from people who got it this way (default: no)

<sub>Needs Manage Roles - Works in servers</sub>

## Remix

Off until someone with Manage Server runs `/setup remix` or turns it on in the dashboard. In the channels it's set to talk in, the bot replies to some messages, answers when you mention it or reply to it, and can post on a timer. It learns from messages sent after it's turned on, or from past ones with `/remix study`, and mixes them with a Markov chain on the bot's own server. It needs 50 messages to start and keeps the last 5,000. Sometimes it captions an image or GIF sent in those channels instead, if the bot has esmBot set up and `Attach Files`, and `/remix image` does it right away. It also learns which emojis people use, and reacts to some messages with them once it has seen 10 messages with emojis; set how often with `react_chance` in `/setup remix`, or 0 to turn it off. Deleting a message makes it forget that message, `/remix optout` stops it learning from you, and turning it off forgets everything.

### /remix

The bot chatting with made-up messages it learned from this server

#### `/remix status`

See if remix is on, where it talks and what it learns from

<sub>Works in servers</sub>

#### `/remix image`

Caption an image or GIF with made-up text, in a channel remix talks in

- `image` (optional, file): The image to caption (default: a random one sent here before)

<sub>Works in servers</sub>

#### `/remix study`

Learn from messages already sent here (needs Manage Server)

- `channel` (optional, channel): Only read this channel (default: every channel it learns from)
- `messages` (optional, whole number): How many to learn, up to 5000 (default: 1000)

<sub>Works in servers</sub>

#### `/remix optout`

Stop remix learning from you and forget your messages here

<sub>Works in servers</sub>

#### `/remix optin`

Let remix learn from your messages here again

<sub>Works in servers</sub>

#### `/remix forget`

Forget everything remix learned here (needs Manage Server)

<sub>Works in servers</sub>

## Server stats

Messages, voice time, reactions, joins and leaves are counted from the moment the bot is updated, so stats fill in over time. Days are in UTC, the last 120 days are kept, bots aren't counted, and AFK channel time doesn't count as voice time.

### /stats

Server activity stats

#### `/stats overview`

Members, messages, voice and reactions at a glance

- `days` (optional, whole number, one of: Last 7 days, Last 14 days, Last 30 days, Last 90 days): How far back to look (default: 7 days)

<sub>Works in servers</sub>

#### `/stats messages`

Messages per day, top chatters and top channels

- `days` (optional, whole number, one of: Last 7 days, Last 14 days, Last 30 days, Last 90 days): How far back to look (default: 7 days)

<sub>Works in servers</sub>

#### `/stats voice`

Time in voice per day and who talks the most

- `days` (optional, whole number, one of: Last 7 days, Last 14 days, Last 30 days, Last 90 days): How far back to look (default: 7 days)

<sub>Works in servers</sub>

#### `/stats reactions`

Reactions per day and top reactors

- `days` (optional, whole number, one of: Last 7 days, Last 14 days, Last 30 days, Last 90 days): How far back to look (default: 7 days)

<sub>Works in servers</sub>

#### `/stats growth`

Joins, leaves and member count over time

- `days` (optional, whole number, one of: Last 7 days, Last 14 days, Last 30 days, Last 90 days): How far back to look (default: 7 days)

<sub>Works in servers</sub>

#### `/stats roles`

Roles by member count

<sub>Works in servers</sub>

#### `/stats channels`

The busiest text and voice channels

- `days` (optional, whole number, one of: Last 7 days, Last 14 days, Last 30 days, Last 90 days): How far back to look (default: 7 days)

<sub>Works in servers</sub>

#### `/stats member`

One member's messages, voice time and reactions

- `user` (optional, user): Who to look at (default: you)
- `days` (optional, whole number, one of: Last 7 days, Last 14 days, Last 30 days, Last 90 days): How far back to look (default: 7 days)

<sub>Works in servers</sub>

### /seen

When someone last sent a message or was in voice here

#### `/seen`

When someone last sent a message or was in voice here

- `user` (required, user): Who to look up

<sub>Works in servers</sub>

### /oldest

The oldest Discord accounts in this server

#### `/oldest`

The oldest Discord accounts in this server

- `count` (optional, whole number): How many to show (default: 10)

<sub>Works in servers</sub>

### /youngest

The newest Discord accounts in this server

#### `/youngest`

The newest Discord accounts in this server

- `count` (optional, whole number): How many to show (default: 10)

<sub>Works in servers</sub>

## Moderation

### /warn

Warn members and see warnings

#### `/warn add`

Warn a member

- `user` (required, user): The user to warn
- `reason` (optional, text): Reason for the warning

<sub>Needs Moderate Members - Works in servers</sub>

#### `/warn remove`

Remove warnings from a member

- `user` (required, user): The user to remove warnings from
- `mode` (optional, text, one of: Most recent warning, Specific warning ID): How to remove warnings
- `amount` (optional, whole number): Amount of recent warnings to remove
- `warn_id` (optional, whole number): Specific warning ID to remove
- `note` (optional, text): Optional note for the unwarn

<sub>Needs Moderate Members - Works in servers</sub>

#### `/warn list`

View your warnings or another user's warnings

- `user` (optional, user): The user to view warnings for

<sub>Works in servers</sub>

### /timeout

Timeout members

#### `/timeout add`

Timeout a member from the server

- `user` (required, user): The user to timeout
- `duration` (required, text): Timeout duration, for example 1m, 1h, or 1d
- `reason` (optional, text): Reason for the timeout

<sub>Needs Moderate Members - Works in servers</sub>

#### `/timeout remove`

Remove a timeout from a member

- `user` (required, user): The user to remove timeout from

<sub>Needs Moderate Members - Works in servers</sub>

### /jail

Jail members

#### `/jail add`

Jail a member

- `user` (required, user): The user to jail
- `duration` (optional, text): Optional duration, for example 10m, 2h, 1d

<sub>Needs Moderate Members - Works in servers</sub>

#### `/jail remove`

Unjail a member

- `user` (required, user): The user to unjail

<sub>Needs Moderate Members - Works in servers</sub>

### /ban

Ban and unban members

#### `/ban add`

Ban a member from the server

- `user` (required, user): The user to ban
- `reason` (optional, text): Reason for the ban

<sub>Needs Ban Members - Works in servers</sub>

#### `/ban remove`

Unban a user from the server

- `identifier` (required, text): User ID or tag to unban

<sub>Needs Ban Members - Works in servers</sub>

### /reactionmute

Stop members from adding reactions

#### `/reactionmute add`

Prevent a member from adding reactions

- `user` (required, user): The user to reaction mute
- `reason` (optional, text): Reason for the reaction mute

<sub>Needs Manage Roles - Works in servers</sub>

#### `/reactionmute remove`

Remove a reaction mute from a member

- `user` (required, user): The user to remove reaction mute from
- `reason` (optional, text): Reason for removing the reaction mute

<sub>Needs Manage Roles - Works in servers</sub>

### /snipe

See recently deleted messages and recent reactions

#### `/snipe message`

Show a recently deleted message in this channel

- `index` (optional, whole number): Which deleted message to snipe

<sub>Works in servers</sub>

#### `/snipe reaction`

View the most recent reaction in this channel

<sub>Works in servers</sub>

#### `/snipe clear`

Clear the snipe data for this channel

<sub>Needs Manage Messages - Works in servers</sub>

### /react

Add or remove the bot's reactions on a message

#### `/react add`

Add a reaction to a message

- `emoji` (required, text): The emoji to react with
- `message_id` (required, text): The ID of the message to react to

<sub>Needs Manage Messages - Works in servers</sub>

#### `/react remove`

Remove one of the bot reactions from a message

- `emoji` (required, text): The emoji reaction to remove
- `message_id` (required, text): The ID of the message to remove the reaction from

<sub>Needs Manage Messages - Works in servers</sub>

#### `/react clear`

Remove all reactions from a message

- `message_id` (required, text): The ID of the message to remove all reactions from

<sub>Needs Manage Messages - Works in servers</sub>

### /vc

Manage your VoiceMaster voice channel

#### `/vc lock`

Lock or unlock your VoiceMaster VC

<sub>Works in servers</sub>

#### `/vc limit`

Set or remove the user limit for your VoiceMaster VC

- `limit` (optional, whole number): User limit from 2-99. Use 0 or leave blank to remove the limit.

<sub>Works in servers</sub>

#### `/vc rename`

Rename your VoiceMaster VC

- `name` (optional, text): New VC name. Leave blank to reset to the default name.

<sub>Works in servers</sub>

#### `/vc kick`

Kick a user from your VoiceMaster VC

- `user` (required, user): The user to kick from your VC

<sub>Works in servers</sub>

#### `/vc delete`

Delete your VoiceMaster VC

<sub>Works in servers</sub>

#### `/vc info`

See who owns a VoiceMaster VC and how it's set up

- `channel` (optional, channel): Which VC (default: the one you're in)

<sub>Works in servers</sub>

#### `/vc ban add`

Ban a member from joining voice channels

- `user` (required, user): Member to VC ban
- `duration` (optional, text): How long, like 30m, 2h or 7d (default: until removed)
- `reason` (optional, text): Why (sent to them in a DM)

<sub>Needs Move Members - Works in servers</sub>

#### `/vc ban remove`

Let a member join voice channels again

- `user` (required, user): Member to un-VC ban

<sub>Needs Move Members - Works in servers</sub>

#### `/vc ban list`

List VC banned members

<sub>Needs Move Members - Works in servers</sub>

### /punishmessage

Change what members are told when they're banned, kicked, timed out, warned or jailed

#### `/punishmessage set`

Use your own message

- `action` (required, text, one of: Ban, Kick, Timeout, Warning, Jail): Which punishment
- `message` (required, text): Placeholders: {user} {server} {moderator} {reason} {duration} {warns}

<sub>Needs Manage Server - Works in servers</sub>

#### `/punishmessage reset`

Go back to the default message

- `action` (required, text, one of: Ban, Kick, Timeout, Warning, Jail): Which punishment

<sub>Needs Manage Server - Works in servers</sub>

#### `/punishmessage toggle`

Turn the message on or off

- `action` (required, text, one of: Ban, Kick, Timeout, Warning, Jail): Which punishment
- `enabled` (required, true/false): Send the message?

<sub>Needs Manage Server - Works in servers</sub>

#### `/punishmessage preview`

See what the message looks like

- `action` (required, text, one of: Ban, Kick, Timeout, Warning, Jail): Which punishment

<sub>Needs Manage Server - Works in servers</sub>

#### `/punishmessage list`

See every punishment message

<sub>Needs Manage Server - Works in servers</sub>

### /appeals

Let banned members appeal their ban

#### `/appeals setup`

Turn on appeals and pick where they go

- `channel` (required, channel): Where appeals are posted for moderators
- `ping` (optional, role): Role to ping for new appeals
- `cooldown` (optional, whole number): Days to wait after a denied appeal before appealing again (default: 7)

<sub>Needs Ban Members - Works in servers</sub>

#### `/appeals questions`

Change the questions banned members answer

<sub>Needs Ban Members - Works in servers</sub>

#### `/appeals settings`

See how appeals are set up

<sub>Needs Ban Members - Works in servers</sub>

#### `/appeals disable`

Stop taking appeals

<sub>Needs Ban Members - Works in servers</sub>

## Tickets

When a ticket closes, its transcript goes to the log channel as an HTML page, a `.txt` file, or both, and the person who opened it gets a copy unless that's turned off. Change both with `/ticket config`.

### /ticket

Support tickets

#### `/ticket setup`

Set up tickets (Manage Server)

- `support-role` (required, role): Role that handles tickets
- `support-role-2` (optional, role): Another role that handles tickets
- `category` (optional, channel): Category for ticket channels (created if left out)
- `log-channel` (optional, channel): Where transcripts go (created if left out)

<sub>Works in servers</sub>

#### `/ticket panel`

Post the "Open a ticket" button (Manage Server)

- `channel` (optional, channel): Channel to post in (defaults to this one)

<sub>Works in servers</sub>

#### `/ticket config`

Change ticket settings, or see them with no options (Manage Server)

- `transcript` (optional, text, one of: HTML page (looks like Discord), Text file (.txt), Both, Don't save transcripts): How closed tickets are saved to the log channel
- `dm-transcript` (optional, true/false): Send the person who opened the ticket a copy when it closes
- `max-open` (optional, whole number): How many open tickets each member can have
- `log-channel` (optional, channel): Where transcripts and ticket logs go
- `add-support-role` (optional, role): Let another role see and handle tickets
- `remove-support-role` (optional, role): Stop a role from handling tickets

<sub>Works in servers</sub>

#### `/ticket disable`

Turn tickets off (Manage Server)

<sub>Works in servers</sub>

#### `/ticket add`

Add someone to this ticket

- `user` (required, user): Who to add

<sub>Works in servers</sub>

#### `/ticket remove`

Remove someone from this ticket

- `user` (required, user): Who to remove

<sub>Works in servers</sub>

#### `/ticket rename`

Rename this ticket

- `name` (required, text): New channel name

<sub>Works in servers</sub>

#### `/ticket claim`

Claim this ticket

<sub>Works in servers</sub>

#### `/ticket close`

Close this ticket

- `reason` (optional, text): Why it was closed

<sub>Works in servers</sub>

## Server protection

Anti-nuke, role caps and role guards read the audit log, so the bot needs `View Audit Log`, and its role has to be above the roles and people it acts on. The server owner is never punished, and only the owner can choose who anti-nuke trusts. Link filtering uses Discord's own AutoMod, so it keeps working while the bot is offline.

### /antinuke

Stop raids and rogue staff from wrecking the server

#### `/antinuke enable`

Turn anti-nuke on

- `punishment` (optional, text, one of: Take away their roles, Kick them, Ban them): What happens to someone who goes over a limit (default: take their roles)
- `alerts` (optional, channel): Where to post alerts (default: the modlog channel)

<sub>Needs Administrator - Works in servers</sub>

#### `/antinuke disable`

Turn anti-nuke off (owner only)

<sub>Needs Administrator - Works in servers</sub>

#### `/antinuke limit`

Change how many of something is too many

- `action` (required, text, one of: Deleting channels, Creating channels, Deleting roles, Creating roles, Banning members, Kicking members, Creating webhooks, Deleting emojis and stickers): What to limit
- `count` (required, whole number): How many are allowed
- `seconds` (optional, whole number): In how many seconds (default: 60)

<sub>Needs Administrator - Works in servers</sub>

#### `/antinuke punishment`

Change what happens to someone who goes over a limit

- `punishment` (required, text, one of: Take away their roles, Kick them, Ban them): The punishment

<sub>Needs Administrator - Works in servers</sub>

#### `/antinuke toggle`

Turn an extra protection on or off

- `protection` (required, text, one of: Kick bots added by people who aren't trusted, Undo staff permissions or staff roles handed out by people who aren't trusted, Punish anyone who prunes members, Punish anyone who changes the vanity link): Which one
- `enabled` (required, true/false): On or off

<sub>Needs Administrator - Works in servers</sub>

#### `/antinuke trust`

Let someone skip anti-nuke, like a co-owner or a bot you trust (owner only)

- `user` (required, user): Who to trust

<sub>Needs Administrator - Works in servers</sub>

#### `/antinuke untrust`

Stop trusting someone (owner only)

- `user` (required, user): Who to stop trusting

<sub>Needs Administrator - Works in servers</sub>

#### `/antinuke settings`

See how anti-nuke is set up

<sub>Needs Administrator - Works in servers</sub>

### /automod

Manage this server's Discord AutoMod rules

#### `/automod words`

Set words, timeouts, and mod alerts for AutoMod

<sub>Needs Administrator - Works in servers</sub>

#### `/automod profile`

Enable profile filtering using your AutoMod words

<sub>Needs Administrator - Works in servers</sub>

#### `/automod spam`

Enable or disable Discord's spam filter

- `enable` (required, text, one of: Yes, No): Whether the spam filter should be enabled

<sub>Needs Administrator - Works in servers</sub>

#### `/automod links`

Block links or Discord invites with Discord's AutoMod

- `block` (required, text, one of: Every link, Only Discord invites, Nothing (turn the filter off)): What to block
- `allowed` (optional, text): Sites that are fine, like youtube.com, tenor.com, spotify.com
- `timeout` (optional, whole number): Also time people out for this many minutes
- `alert` (optional, true/false): Post an alert in the modlog channel (default: no)
- `exempt_role` (optional, role): This role can post links
- `exempt_channel` (optional, channel): Links are fine in this channel

<sub>Needs Administrator - Works in servers</sub>

#### `/automod mentions`

Block messages that mention too many people or roles

- `max` (required, whole number): Most mentions allowed in one message, up to 50 (0 = turn the filter off)
- `raid_protection` (optional, true/false): Also let Discord detect and block mention raids (default: yes)
- `timeout` (optional, whole number): Also time people out for this many minutes
- `alert` (optional, true/false): Post an alert in the modlog channel (default: no)
- `exempt_role` (optional, role): This role can mention as many as they want
- `exempt_channel` (optional, channel): Mentions aren't limited in this channel

<sub>Needs Administrator - Works in servers</sub>

### /rolecap

Limit how many members can have a role

#### `/rolecap set`

Cap a role

- `role` (required, role): The role
- `max` (required, whole number): Most members that can have it

<sub>Needs Manage Roles - Works in servers</sub>

#### `/rolecap remove`

Take the cap off a role

- `role` (required, role): The role

<sub>Needs Manage Roles - Works in servers</sub>

#### `/rolecap list`

See every capped role

<sub>Needs Manage Roles - Works in servers</sub>

### /roleguard

Only let certain people give out a role

#### `/roleguard add`

Guard a role

- `role` (required, role): The role to guard
- `allow_role` (optional, role): Members with this role can still give it
- `allow_user` (optional, user): This person can still give it
- `guard_removal` (optional, true/false): Also stop others from taking it away (default: no)
- `timeout` (optional, whole number): Time out whoever tries, for this many minutes (default: don't)

<sub>Needs Manage Server - Works in servers</sub>

#### `/roleguard allow`

Let another role or person give a guarded role

- `role` (required, role): The guarded role
- `allow_role` (optional, role): Members with this role can give it
- `allow_user` (optional, user): This person can give it

<sub>Needs Manage Server - Works in servers</sub>

#### `/roleguard disallow`

Stop a role or person from giving a guarded role

- `role` (required, role): The guarded role
- `allow_role` (optional, role): The role to take off the list
- `allow_user` (optional, user): The person to take off the list

<sub>Needs Manage Server - Works in servers</sub>

#### `/roleguard remove`

Stop guarding a role

- `role` (required, role): The role

<sub>Needs Manage Server - Works in servers</sub>

#### `/roleguard list`

See every guarded role

<sub>Needs Manage Server - Works in servers</sub>

## last.fm

Link your account once with `/fm connect`. Artist charts and artist pictures use Spotify artist photos when the bot has Spotify keys.

### /fm

last.fm: what you're playing, your stats and linking your account

#### `/fm np`

Show your current or most recently played track

- `username` (optional, text): last.fm username (optional if linked)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm connect`

Link your Discord account to last.fm

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm disconnect`

Unlink your last.fm account

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm profile`

Show a summary of your linked last.fm profile

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm cover`

Show the album cover for your last played track (last.fm)

- `username` (optional, text): last.fm username (optional if linked)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm chart`

Build a last.fm album or artist collage

- `type` (required, text, one of: Albums, Artists): What to chart
- `size` (required, text, one of: 1x1, 1x2, 1x3, 1x4, 1x5, 2x1, 2x2, 2x3, 2x4, 2x5, 3x1, 3x2, 3x3, 3x4, 3x5, 4x1, 4x2, 4x3, 4x4, 4x5, 5x1, 5x2, 5x3, 5x4, 5x5): Grid size
- `period` (optional, text, one of: Past 7 days, Past 30 days, Past 3 months, Past 6 months, Past year, All-time): Listening period
- `username` (optional, text): last.fm username, optional if linked

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm topartists`

Show a last.fm user's top artists

- `username` (optional, text): last.fm username, optional if linked
- `period` (optional, text, one of: Week, Month, Year): Time period

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm topalbums`

Show a last.fm user's top albums

- `username` (optional, text): last.fm username, optional if linked
- `period` (optional, text, one of: Week, Month, Year): Time period

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm toptracks`

Show a last.fm user's top tracks

- `username` (optional, text): last.fm username, optional if linked
- `period` (optional, text, one of: Week, Month, Year): Time period

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm albumplays`

Show your play count for an album on last.fm

- `album` (optional, text): Album name, optional to use your current/recent album
- `artist` (optional, text): Artist name, required if album is provided
- `username` (optional, text): last.fm username, optional if linked

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/fm trackplays`

Show your play count for a track on last.fm

- `track` (optional, text): Track name, optional to use your current/recent track
- `artist` (optional, text): Artist name, required if track is provided
- `username` (optional, text): last.fm username, optional if linked

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Music

Shazam finds the song in a video or audio file and replies with Apple Music and Spotify links above the result. Long videos are sampled at a few points, so the song doesn't need to start at the beginning.

### /shazam

Find the song playing in a video or audio file

#### `/shazam`

Find the song playing in a video or audio file

- `file` (optional, file): A video or audio file
- `link` (optional, text): A link to a Discord message with a video, or to a media file

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### Shazam (message menu)

Right-click a message > Apps > Shazam

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /metadata

View or edit the tags on an audio file

#### `/metadata view`

Show the tags, cover art and explicit/clean advisory of an audio file

- `file` (required, file): The audio file (MP3, M4A, AAC, FLAC, OGG, Opus or WAV)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/metadata edit`

Change tags and get the edited file back (empty a tag with "-")

- `file` (required, file): The audio file (MP3, M4A, AAC, FLAC, OGG, Opus or WAV)
- `advisory` (optional, text, one of: Explicit, Clean, None): iTunes explicit/clean advisory (ITUNESADVISORY)
- `title` (optional, text): Title ("-" to remove)
- `artist` (optional, text): Artist ("-" to remove)
- `album` (optional, text): Album ("-" to remove)
- `albumartist` (optional, text): Album artist ("-" to remove)
- `genre` (optional, text): Genre ("-" to remove)
- `year` (optional, text): Year ("-" to remove)
- `track` (optional, text): Track ("-" to remove)
- `disc` (optional, text): Disc ("-" to remove)
- `composer` (optional, text): Composer ("-" to remove)
- `comment` (optional, text): Comment ("-" to remove)
- `cover` (optional, file): New cover art image (JPG or PNG)
- `remove_cover` (optional, true/false): Remove the cover art

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Movies and TV

Start typing a title and pick it from the list. Data comes from TMDB.

### /movie

Look up a movie: plot, rating, cast and where to watch

#### `/movie`

Look up a movie: plot, rating, cast and where to watch

- `title` (required, text, suggests as you type): The movie to look up (pick one from the list or type a title)

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /show

Look up a TV show: plot, rating, cast and where to watch

#### `/show`

Look up a TV show: plot, rating, cast and where to watch

- `title` (required, text, suggests as you type): The TV show to look up (pick one from the list or type a title)

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Social profiles

Steam and Minecraft lookups work out of the box. Twitch needs `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET`, and Reddit needs `REDDIT_CLIENT_ID` and `REDDIT_CLIENT_SECRET`, in the bot's `.env`.

### /social

Look up profiles on GitHub, X, Instagram, Steam, Twitch, Reddit and more

#### `/social embed`

Show an X, Instagram, TikTok or sandbox post with its media

- `link` (required, text): The post link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social github profile`

A GitHub user or organization

- `user` (required, text): GitHub username or profile link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social github repository`

A GitHub repository

- `repo` (required, text): owner/name or a GitHub link, like discordjs/discord.js

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social twitter`

An X (Twitter) profile

- `user` (required, text): X username or profile link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social instagram`

An Instagram profile

- `user` (required, text): Instagram username or profile link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social roblox`

A Roblox profile and avatar

- `user` (required, text): Roblox username, user ID or profile link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social sandbox profile`

A sandbox profile

- `user` (required, text): sandbox username or profile link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social sandbox post`

A sandbox post

- `post` (required, text): Post link or number

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social steam`

A Steam profile

- `user` (required, text): Steam custom URL name, SteamID64 or profile link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social minecraft`

A Minecraft Java account, skin and NameMC profile

- `user` (required, text): Minecraft username, UUID or NameMC link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social twitch`

A Twitch channel and whether it's live

- `user` (required, text): Twitch username or channel link

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social reddit user`

A Reddit user

- `user` (required, text): Reddit username, like spez or u/spez

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/social reddit subreddit`

A subreddit and what's hot in it

- `subreddit` (required, text): Subreddit name or link, like r/discordapp

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Creator alerts

Posts in a channel when someone goes live on Twitch or YouTube, or posts a YouTube video (Shorts aren't included) or SoundCloud track. Twitch is checked every minute, YouTube every 5 and SoundCloud every 15, but YouTube's feeds can be about 15 minutes behind. Each server can have up to 25 alerts, and each one can have its own message, set with `/alerts message` or in the dashboard. Placeholders like `{creator}`, `{title}` and `{link}` are filled in (`{category}` is the Twitch category or SoundCloud genre); the role is pinged at the start unless the message has `{role}` somewhere else. Twitch needs `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` in the bot's `.env`, and YouTube streams need `YOUTUBE_API_KEY`. YouTube videos and SoundCloud work without a key, but SoundCloud needs `yt-dlp`.

### /alerts

Post in a channel when a creator goes live, or posts a YouTube video or SoundCloud track

#### `/alerts add`

Add an alert, or change the channel and role of one you have

- `type` (required, text, one of: Twitch streams, YouTube videos, YouTube streams, SoundCloud tracks): What to post about
- `creator` (required, text): Twitch username, YouTube @handle, SoundCloud name, or a link
- `channel` (required, channel): Where to post
- `role` (optional, role): A role to ping (default: nobody)
- `message` (optional, text): What to say. {creator} {title} {category} {link} {role} {server}
- `embed` (optional, true/false): Show the title and preview picture (default: yes)

<sub>Needs Manage Server - Works in servers</sub>

#### `/alerts message`

Change or preview what an alert says

- `creator` (required, text, suggests as you type): The creator whose alert to change
- `text` (optional, text): What to say. {creator} {title} {category} {link} {role} {server}
- `embed` (optional, true/false): Show the title and preview picture
- `reset` (optional, true/false): Go back to the default message

<sub>Needs Manage Server - Works in servers</sub>

#### `/alerts remove`

Remove an alert

- `creator` (required, text, suggests as you type): The creator to stop posting about

<sub>Needs Manage Server - Works in servers</sub>

#### `/alerts list`

See every alert in this server

<sub>Needs Manage Server - Works in servers</sub>

## Video downloads

Off until someone with Manage Server runs `/setup downloads` or turns it on in the dashboard. Works for YouTube, TikTok, X and most other video sites, up to 4 minutes; videos too big for the server's upload limit are compressed.

### /download

Download a video (up to 4 minutes) from a link

#### `/download`

Download a video (up to 4 minutes) from a link

- `url` (required, text): The video link

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Images

Image effects are powered by [esmBot](https://github.com/esmBot/esmBot) (MIT, see `esmBot/LICENSE`). With no image or link, the bot uses the latest image in the channel. Some effects use `text` (put a comma between top and bottom text), `amount`, `font` or `option`; the effect list shows which.

### /image

Edit an image with one of many effects (powered by esmBot)

#### `/image`

Edit an image with one of many effects (powered by esmBot)

- `effect` (required, text, suggests as you type): The effect to apply
- `image` (optional, file): The image to edit (default: the latest image in the channel)
- `link` (optional, text): Or: a link to the image
- `text` (optional, text): Text for caption, meme, motivate... (use a comma to split top/bottom)
- `amount` (optional, number): Number some effects use (shown next to the effect name)
- `font` (optional, text, one of: futura, impact, helvetica, arial, roboto, noto, times, comic sans ms, ubuntu): Font for text effects
- `option` (optional, true/false): Extra switch some effects have (e.g. snow globe, caption on top)
- `gif` (optional, true/false): Output a GIF

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /compress

Make an image smaller

#### `/compress`

Make an image smaller

- `file` (optional, file): The image to compress
- `link` (optional, text): Or a link to an image
- `quality` (optional, whole number): 1-100, lower is smaller (default: 70)
- `format` (optional, text, one of: Automatic, JPEG, WebP, PNG, GIF): What to save it as (default: picks the smallest that fits)
- `max_size` (optional, whole number): Shrink so the longest side is at most this many pixels

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /ocr

Pull the text out of an image

#### `/ocr`

Pull the text out of an image

- `file` (optional, file): The image to read
- `link` (optional, text): Or a link to an image
- `language` (optional, text, one of: English, Spanish, French, German, Portuguese, Italian, Dutch, Polish, Turkish, Russian, Ukrainian, Arabic, Hindi, Japanese, Korean, Chinese (Simplified), Chinese (Traditional)): The language of the text (default: English)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### Read Text (message menu)

Right-click a message > Apps > Read Text

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Transcribing

Speech is turned into text on the bot's own server with Whisper, so nothing is sent anywhere. The first transcription after a restart downloads the model (about 80 MB) and takes a little longer. Files can be up to 10 minutes long.

### /transcribe

Write out what's said in a video, voice message or audio file

#### `/transcribe`

Write out what's said in a video, voice message or audio file

- `file` (optional, file): The video or audio file
- `link` (optional, text): Or a direct link to a video or audio file
- `language` (optional, text, one of: English, Spanish, French, German, Portuguese, Italian, Dutch, Polish, Turkish, Russian, Ukrainian, Arabic, Hindi, Japanese, Korean, Chinese, Vietnamese, Indonesian, Swedish, Tagalog): The language they're speaking (default: English)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### Transcribe (message menu)

Right-click a message > Apps > Transcribe

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Games

### /game

Play games: rock paper scissors, tic-tac-toe, Akinator and flags

#### `/game rps`

Play rock paper scissors against the bot or someone else

- `opponent` (optional, user): Who to play against (default: me)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/game tictactoe`

Play tic-tac-toe against someone or against zekbot420

- `opponent` (optional, user): Who to challenge (leave empty to play the bot)
- `difficulty` (optional, text, one of: Easy, Hard (unbeatable)): Bot difficulty (default: hard)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/game akinator`

Think of a character and Akinator will guess who it is

- `child_mode` (optional, true/false): Leave out adult characters (default: on)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/game flags play`

Start a flag guessing game in this channel

- `rounds` (optional, whole number): How many flags (default 5)

<sub>Works in servers</sub>

#### `/game flags leaderboard`

Top flag guessers in this server

<sub>Works in servers</sub>

### /juul

Hit your juul

#### `/juul hit`

Take a puff

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/juul charge`

Charge your juul back to full

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /choose

Can't decide? I'll pick one for you

#### `/choose`

Can't decide? I'll pick one for you

- `option1` (required, text): The first choice
- `option2` (required, text): The second choice
- `option3` (optional, text): Another choice
- `option4` (optional, text): Another choice
- `option5` (optional, text): Another choice
- `option6` (optional, text): Another choice
- `option7` (optional, text): Another choice
- `option8` (optional, text): Another choice
- `option9` (optional, text): Another choice
- `option10` (optional, text): Another choice

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Roleplay and family

GIFs come from [nekos.best](https://nekos.best). Families are shared across every server, like on MarriageBot: you can have one partner, and each person has one parent (their partner counts as a parent too).

### /roleplay

Hug, kiss, pat and more, with anime GIFs

#### `/roleplay hug`

Hugs someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay kiss`

Kisses someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay pat`

Pats someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay cuddle`

Cuddles someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay peck`

Gives a little kiss to someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay blowkiss`

Blows a kiss to someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay handhold`

Holds hands with someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay highfive`

High fives someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay handshake`

Shakes hands with someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay carry`

Carries someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay lappillow`

Lets someone rest on their lap

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay kabedon`

Pins someone against the wall

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay feed`

Feeds someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay tickle`

Tickles someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay poke`

Pokes someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay wave`

Waves at someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay stare`

Stares at someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay bite`

Bites someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay slap`

Slaps someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay punch`

Punches someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay kick`

Kicks someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/roleplay shoot`

Shoots someone

- `user` (required, user): Who

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /emote

Show how you feel with an anime GIF

#### `/emote`

Show how you feel with an anime GIF

- `feeling` (required, text, one of: blush (is blushing), cry (is crying), dance (is dancing), happy (is happy), laugh (is laughing), smile (smiles), smug (looks smug), pout (is pouting), angry (is angry), bored (is bored), sleep (is sleeping), yawn (yawns), think (is thinking), shrug (shrugs), facepalm (facepalms), wink (winks), nod (nods), nope (says nope), run (runs away), clap (claps), thumbsup (gives a thumbs up), salute (salutes), tableflip (flips a table), teehee (giggles), shocked (is shocked)): What you're doing

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /family

Marry, adopt and build a family tree

#### `/family marry`

Ask someone to marry you

- `user` (required, user): Who to propose to

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/family divorce`

End your marriage

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/family adopt`

Ask to adopt someone

- `user` (required, user): Who to adopt

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/family disown`

Remove one of your children

- `user` (required, user): Which child

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/family runaway`

Leave your parent

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/family view`

See someone's partner, parents and children

- `user` (optional, user): Whose family (default: yours)

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/family tree`

See the whole family tree

- `user` (optional, user): Whose tree (default: yours)

<sub>Works anywhere, including DMs and servers without the bot</sub>

## Tools

Right-click a user and pick **Apps** for their avatar, server avatar, banner, profile info, or what they're playing on last.fm.

### /time

Timezones, time conversion, reminders and timers

#### `/time convert`

Convert a time to your saved timezone

- `time` (required, text): The time to convert, like 5PM EST, 7:30 PM PST, or 22:00 GMT+2

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/time timezone`

Set your timezone

- `timezone` (required, text): Your GMT timezone, like GMT-5, GMT+1, -8, or +05:30

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/time zones`

Get help with GMT timezone formats

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/time remind`

Set a reminder

- `date` (required, text): When: 10m, 2h30m, 3d, 1w, or MM-DD-YYYY
- `reason` (optional, text): What it is for

<sub>Works in servers and DMs with the bot</sub>

#### `/time timer`

Set a timer

- `time` (required, text): Duration, e.g. 10m, 2h, 3d. Numbers default to minutes.
- `reason` (optional, text): What it is for

<sub>Works in servers and DMs with the bot</sub>

### /translate

Translate text, properly or badly

#### `/translate text`

Translate text to another language

- `text` (required, text): The text to translate
- `target` (optional, text): Language to translate to, for example en, es, fr, ja
- `source` (optional, text): Source language, or leave blank for auto-detect

<sub>Works in servers and DMs with the bot</sub>

#### `/translate bad`

Badly translate text word-by-word

- `source` (required, text): Source language code, example: en
- `destination` (required, text): Destination language code, example: fr
- `text` (required, text): The text to badly translate

<sub>Works in servers and DMs with the bot</sub>

### /emoji

Add emoji to the server or get an emoji's image

#### `/emoji add`

Add an emoji to the server from a link or attachment

- `name` (required, text): The emoji name
- `url` (optional, text): A direct image/gif URL
- `file` (optional, file): An image/gif file to use as the emoji

<sub>Works in servers</sub>

#### `/emoji fetch`

Fetch the raw image file for a custom Discord emoji

- `emoji` (required, text): The custom Discord emoji to fetch

<sub>Works in servers</sub>

### /user

See someone's avatar, banner and profile info

#### `/user avatar`

Show a user's avatar

- `user` (optional, user): User to show the avatar for

<sub>Works in servers and DMs with the bot</sub>

#### `/user banner`

Show a user's banner

- `user` (optional, user): User to show the banner for

<sub>Works in servers and DMs with the bot</sub>

#### `/user info`

Account age, join date, roles and more about someone

- `user` (optional, user): Who to look up (default: you)

<sub>Works in servers and DMs with the bot</sub>

#### `/user serveravatar`

Show a user's server-specific profile picture

- `user` (optional, user): User to show the server-specific profile picture for

<sub>Works in servers</sub>

#### `/user serverbanner`

Show a user's server-specific banner

- `user` (optional, user): User to show the server-specific banner for

<sub>Works in servers</sub>

#### Avatar (user menu)

Right-click a user > Apps > Avatar

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### Server Avatar (user menu)

Right-click a user > Apps > Server Avatar

<sub>Works in servers</sub>

#### Banner (user menu)

Right-click a user > Apps > Banner

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### User Info (user menu)

Right-click a user > Apps > User Info

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### Now Playing (user menu)

Right-click a user > Apps > Now Playing

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /alias

Your own shortcuts for prefix commands

#### `/alias add`

Make a shortcut, like "np" for "fm"

- `name` (required, text): What you'll type after the prefix
- `command` (required, text): The command it runs, with any arguments, like "ban spam"

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/alias remove`

Delete a shortcut

- `name` (required, text, suggests as you type): The shortcut to delete

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/alias list`

See your shortcuts

<sub>Works anywhere, including DMs and servers without the bot</sub>

### /bot

About zekbot420: info, latency, status, uptime and donating

#### `/bot donate`

Support zekbot420 on Ko-fi

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/bot info`

Show information about zekbot420

<sub>Works in servers and DMs with the bot</sub>

#### `/bot ping`

Check the bot latency

<sub>Works anywhere, including DMs and servers without the bot</sub>

#### `/bot status`

Check zekbot420 service status

<sub>Works in servers and DMs with the bot</sub>

#### `/bot uptime`

Show how long zekbot420 has been online

<sub>Works in servers and DMs with the bot</sub>

### /fortnite

Fortnite stats and the item shop

#### `/fortnite stats`

Fetch Fortnite BR stats for a player

- `username` (required, text): The player's username
- `platform` (optional, text, one of: Epic, PlayStation, Xbox): Account platform (default: epic)
- `window` (optional, text, one of: Lifetime, Season): Time window (default: lifetime)

<sub>Works in servers and DMs with the bot</sub>

#### `/fortnite shop`

View the current Fortnite item shop

- `section` (optional, text, one of: Featured, Daily): Which section to view (default: featured)

<sub>Works in servers and DMs with the bot</sub>

## Prefix commands

The default prefix is `,`; each server can change it with `/prefix set`.

| Command | What it does |
| --- | --- |
| `,fm` | What you're playing on last.fm. `,fm connect` and `,fm disconnect` link and unlink your account. |
| `,am` / `,spotify` | Link the song you're playing on last.fm on Apple Music or Spotify. Also `,am @user` or `,am <last.fm name>`. |
| `,shazam` | Find the song in an attached video or audio file, or in the message you reply to. |
| `,movie <title>` / `,show <title>` | Look up a movie or TV show (also `,film`, `,tv` and `,series`). |
| `,seen @user` | When someone last sent a message or was in voice here. |
| `,oldest` / `,youngest` | The oldest and newest Discord accounts in the server. Add a number to show more. |
| `,userinfo @user` | Account age, join date, roles and more (also `,ui` and `,whois`). |
| `,honeytrap setup` | Make a honeypot channel that bans compromised accounts when they post in it (also `,trap`). `,honeytrap remove` turns it off and `,honeytrap stats` shows how many it caught. |
| `,choose a, b` | Pick one for you. Split choices with commas, `|` or "or". |
| `,compress` / `,ocr` / `,transcribe` | Work on an attached file, the message you reply to, a link, or the last image or video in the channel. |
| `,vcinfo` | Who owns your VoiceMaster VC and how it's set up. |
| `,hug @user` | Every `/roleplay` action and `/emote` feeling works as a prefix command, like `,kiss`, `,pat` or `,cry`. Kicking is `,kickrp`. |
| `,marry @user` | Also `,divorce`, `,adopt`, `,disown`, `,runaway`, `,partner` and `,tree`. |
| `,alias add <name> <command>` | Your own shortcut, like `,alias add np fm`. Then `,np` runs `,fm`. |

## Renamed commands

These commands still work the same way under their new names.

| Old | New |
| --- | --- |
| `/nowplaying` | `/fm np` |
| `/connectfm` | `/fm connect` |
| `/disconnectfm` | `/fm disconnect` |
| `/fmprofile` | `/fm profile` |
| `/cover` | `/fm cover` |
| `/chart` | `/fm chart` |
| `/topartists, /topalbums, /toptracks` | `/fm topartists, /fm topalbums, /fm toptracks` |
| `/albumplays, /trackplays` | `/fm albumplays, /fm trackplays` |
| `/rank, /leaderboard` | `/level rank, /level leaderboard` |
| `/warn, /unwarn, /warnings` | `/warn add, /warn remove, /warn list` |
| `/timeout, /untimeout` | `/timeout add, /timeout remove` |
| `/jail, /unjail` | `/jail add, /jail remove` |
| `/ban, /unban` | `/ban add, /ban remove` |
| `/reactionmute, /unreactionmute` | `/reactionmute add, /reactionmute remove` |
| `/snipe, /rs, /clearsnipe` | `/snipe message, /snipe reaction, /snipe clear` |
| `/react, /removereact, /removeallreacts` | `/react add, /react remove, /react clear` |
| `/addemoji, /fetchemoji` | `/emoji add, /emoji fetch` |
| `/avatar, /banner, /serveravatar, /serverbanner` | `/user avatar, /user banner, /user serveravatar, /user serverbanner` |
| `/donate, /info, /ping, /status, /uptime` | `/bot donate, /bot info, /bot ping, /bot status, /bot uptime` |
| `/lvc, /sl, /rmvc, /kvc, /dvc, /vcban` | `/vc lock, /vc limit, /vc rename, /vc kick, /vc delete, /vc ban` |
| `/convert time, /set timezone, /helptz` | `/time convert, /time timezone, /time zones` |
| `/remindme, /settimer` | `/time remind, /time timer` |
| `/translate, /badtranslate` | `/translate text, /translate bad` |
| `/fnstats, /itemshop` | `/fortnite stats, /fortnite shop` |
| `/rps, /tictactoe, /akinator, /flags` | `/game rps, /game tictactoe, /game akinator, /game flags` |
| `/roblox` | `/social roblox` |
