const { AttachmentBuilder, AuditLogEvent, EmbedBuilder, PermissionsBitField } = require('discord.js');
const { modlogChannel } = require('./features/modlogConfig');

const IGNORED_GLOBAL_AVATAR_USER_IDS = new Set(['356268235697553409']);
const AUDIT_LOG_WINDOW_MS = 15 * 1000;

const CHANNEL_TYPES = {
    0: 'Text Channel',
    2: 'Voice Channel',
    4: 'Category',
    5: 'Announcement Channel',
    13: 'Stage Channel',
    15: 'Forum Channel',
    16: 'Media Channel',
};

const safeTag = (userLike) => userLike?.tag ?? userLike?.user?.tag ?? 'Unknown';

function safeCall(fn) {
    try {
        return fn() ?? null;
    } catch {
        return null;
    }
}

const avatarOf = (userLike, options) => safeCall(() => userLike?.displayAvatarURL?.(options));
const userAvatar = (userLike) => avatarOf(userLike?.user ?? userLike, { size: 1024 });
const memberAvatar = (member) => avatarOf(member, { size: 1024 });

function truncate(value, maxLength = 1024) {
    const text = value == null ? '' : String(value);
    if (!text.length) return '*No content*';
    return text.length <= maxLength ? text : `${text.slice(0, maxLength - 3)}...`;
}

const field = (name, value, inline = true) => ({ name, value: String(value), inline });
const timeField = () => field('Time', `<t:${Math.floor(Date.now() / 1000)}:R>`);
const optionalField = (condition, name, value, inline = true) => (condition ? [field(name, value, inline)] : []);

const channelMention = (channel) => (channel?.id ? `<#${channel.id}>` : 'Unknown');
const channelTypeLabel = (channel) => (channel ? CHANNEL_TYPES[channel.type] ?? `Unknown (${channel.type})` : 'Unknown');
const roleDisplay = (role) => (role?.id ? `<@&${role.id}>` : 'Unknown');
const userDisplay = (userLike) => `${safeTag(userLike)} (${userLike?.id ?? userLike?.user?.id ?? 'Unknown'})`;
const userField = (userLike) => field('User', `${userLike?.user?.tag ?? userLike?.tag ?? 'Unknown'} (${userLike?.id ?? 'Unknown'})`);

function messageJumpLink(message) {
    if (!message?.guild?.id || !message?.channel?.id || !message?.id) return 'Unavailable';
    return `https://discord.com/channels/${message.guild.id}/${message.channel.id}/${message.id}`;
}

function rolePermissionsText(role) {
    const permissions = safeCall(() => (role?.permissions instanceof PermissionsBitField
        ? role.permissions
        : new PermissionsBitField(role?.permissions?.bitfield ?? role?.permissions ?? 0n)).toArray());
    if (!permissions) return 'Unable to read permissions';
    return permissions.length ? permissions.join(', ') : 'No permissions';
}

function avatarChangeValue(oldUrl, newUrl) {
    return [
        oldUrl ? `[Old Avatar](${oldUrl})` : 'Old Avatar: None',
        newUrl ? `[New Avatar](${newUrl})` : 'New Avatar: None',
    ].join('\n');
}

function attachmentLinks(message) {
    const attachments = message?.attachments;
    if (!attachments?.size) return null;
    return [...attachments.values()].map((att) => `[${att.name ?? 'attachment'}](${att.url})`).join('\n');
}

function firstImageUrl(message) {
    const attachments = message?.attachments;
    if (!attachments?.size) return null;
    const image = [...attachments.values()].find((att) =>
        att.contentType?.startsWith('image/') ?? /\.(png|jpe?g|gif|webp)$/i.test(att.name ?? ''));
    return image?.url ?? null;
}

async function auditExecutor(guild, type, targetId) {
    const fallback = guild?.client?.user ?? null;
    if (!guild || !type || !targetId) return fallback;
    try {
        const logs = await guild.fetchAuditLogs({ type, limit: 6 });
        const entry = logs.entries.find((e) => e.target?.id === targetId && Date.now() - e.createdTimestamp < AUDIT_LOG_WINDOW_MS);
        return entry?.executor ?? fallback;
    } catch {
        return fallback;
    }
}

function buildEmbed({ color, title, actor, description, fields = [], thumbnail, image }) {
    const embed = new EmbedBuilder().setColor(color).setTitle(title).setTimestamp();
    const iconURL = avatarOf(actor);
    embed.setAuthor(iconURL ? { name: safeTag(actor), iconURL } : { name: safeTag(actor) });
    if (description) embed.setDescription(description);
    if (fields.length) embed.addFields(...fields);
    if (thumbnail) embed.setThumbnail(thumbnail);
    if (image) embed.setImage(image);
    return embed;
}

async function send(channel, payload) {
    if (!channel) return;
    try {
        await channel.send(payload);
    } catch (err) {
        console.error('Failed to send modlog message:', err);
    }
}

async function post(guild, spec, extra = {}) {
    const channel = await modlogChannel(guild);
    if (!channel) return;
    await send(channel, { embeds: [buildEmbed(spec)], ...extra });
}

async function dm(target, embed) {
    try {
        await (target?.user ?? target)?.send({ embeds: [embed] });
    } catch {
        return null;
    }
}

async function logMessageDeletion(_client, message, author) {
    let content = '*No content*';
    if (message?.content?.length) content = message.content;
    else if (message?.attachments?.size > 0) content = '*No text content (attachment only)*';
    else if (message?.partial) content = '*Content unavailable — message was not cached before deletion*';

    const links = attachmentLinks(message);
    await post(message?.guild, {
        color: '#fc6603',
        title: 'Message Deleted',
        actor: message?.author,
        description: `**Message:**\n${content}`,
        image: firstImageUrl(message),
        fields: [
            field('Author', userDisplay(message?.author)),
            field('Deleted By', safeTag(author)),
            field('Channel', channelMention(message?.channel)),
            field('Message ID', message?.id ?? 'Unknown'),
            ...optionalField(links, 'Attachments', truncate(links), false),
            timeField(),
        ],
    });
}

async function logMessageEdit(_client, oldMessage, newMessage) {
    const message = newMessage ?? oldMessage;
    if (oldMessage?.author?.bot || newMessage?.author?.bot) return;

    const before = oldMessage?.content;
    const after = newMessage?.content;
    if (typeof before !== 'string' || typeof after !== 'string' || before === after) return;

    const links = attachmentLinks(message);
    await post(message?.guild, {
        color: '#3498db',
        title: 'Message Edited',
        actor: message?.author,
        fields: [
            field('Author', userDisplay(message?.author)),
            field('Channel', channelMention(message?.channel)),
            field('Message ID', message?.id ?? 'Unknown'),
            field('Jump Link', messageJumpLink(message), false),
            timeField(),
            field('Before', truncate(before || '*No previous content available*'), false),
            field('After', truncate(after || '*No new content available*'), false),
            ...optionalField(links, 'Attachments', truncate(links), false),
        ],
    });
}

async function logMemberJoin(_client, member) {
    const created = member?.user?.createdTimestamp;
    await post(member?.guild, {
        color: '#43b581',
        title: 'Member Joined',
        actor: member?.user,
        fields: [userField(member), field('Account Created', created ? `<t:${Math.floor(created / 1000)}:R>` : 'Unknown'), timeField()],
    });
}

async function logMemberLeave(_client, member) {
    await post(member?.guild, { color: '#ff5555', title: 'Member Left', actor: member?.user, fields: [userField(member), timeField()] });
}

async function logChannelCreate(_client, channel) {
    await post(channel?.guild, {
        color: '#43b581',
        title: 'Channel Created',
        actor: channel?.client?.user,
        fields: [field('Channel', channelMention(channel)), field('Type', channelTypeLabel(channel)), timeField()],
    });
}

async function logChannelDelete(_client, channel) {
    await post(channel?.guild, {
        color: '#ff5555',
        title: 'Channel Deleted',
        actor: channel?.client?.user,
        fields: [field('Channel', `${channel?.name ?? 'Unknown'} (${channel?.id ?? 'Unknown'})`), field('Type', channelTypeLabel(channel)), timeField()],
    });
}

async function logRoleCreate(_client, role) {
    if (!await modlogChannel(role?.guild)) return;
    const executor = await auditExecutor(role?.guild, AuditLogEvent.RoleCreate, role?.id);
    await post(role?.guild, {
        color: '#43b581',
        title: 'Role Created',
        actor: role?.client?.user,
        fields: [
            field('Role', roleDisplay(role)),
            field('Created By', safeTag(executor)),
            timeField(),
            field('Permissions', truncate(rolePermissionsText(role)), false),
        ],
    });
}

function roleChanges(oldRole, newRole) {
    const changes = [
        ...optionalField(oldRole?.name !== newRole?.name, 'Name Changed', `${oldRole?.name ?? 'Unknown'} → ${newRole?.name ?? 'Unknown'}`, false),
        ...optionalField(oldRole?.hexColor !== newRole?.hexColor, 'Color Changed', `${oldRole?.hexColor ?? 'Unknown'} → ${newRole?.hexColor ?? 'Unknown'}`, false),
    ];
    if (rolePermissionsText(oldRole) !== rolePermissionsText(newRole)) {
        const before = oldRole?.permissions?.toArray?.() ?? [];
        const after = newRole?.permissions?.toArray?.() ?? [];
        const list = (perms) => truncate(perms.length ? perms.join(', ') : 'None');
        changes.push(
            field('Permissions Added', list(after.filter((p) => !before.includes(p))), false),
            field('Permissions Removed', list(before.filter((p) => !after.includes(p))), false)
        );
    }
    return changes;
}

async function logRoleUpdate(_client, oldRole, newRole) {
    const guild = newRole?.guild ?? oldRole?.guild;
    const changes = roleChanges(oldRole, newRole);
    if (!changes.length || !await modlogChannel(guild)) return;

    const executor = await auditExecutor(guild, AuditLogEvent.RoleUpdate, newRole?.id);
    await post(guild, {
        color: '#f1c40f',
        title: 'Role Updated',
        actor: newRole?.client?.user,
        fields: [field('Role', roleDisplay(newRole)), field('Updated By', safeTag(executor)), timeField(), ...changes],
    });
}

async function logMemberRoleUpdate(_client, oldMember, newMember) {
    const oldRoles = oldMember?.roles?.cache;
    const newRoles = newMember?.roles?.cache;
    if (!oldRoles || !newRoles) return;

    const added = newRoles.filter((role) => !oldRoles.has(role.id));
    const removed = oldRoles.filter((role) => !newRoles.has(role.id));
    if (!added.size && !removed.size) return;

    const listRoles = (roles) => truncate(roles.map(roleDisplay).join('\n'));
    await post(newMember?.guild ?? oldMember?.guild, {
        color: added.size ? '#43b581' : '#ff5555',
        title: 'Member Roles Updated',
        actor: newMember?.user ?? oldMember?.user,
        fields: [
            field('User', `${newMember?.user?.tag ?? oldMember?.user?.tag ?? 'Unknown'} (${newMember?.id ?? oldMember?.id ?? 'Unknown'})`),
            timeField(),
            ...optionalField(added.size, 'Roles Added', listRoles(added), false),
            ...optionalField(removed.size, 'Roles Removed', listRoles(removed), false),
        ],
    });
}

async function logMemberProfileUpdate(_client, oldMember, newMember) {
    const oldAvatar = memberAvatar(oldMember);
    const newAvatar = memberAvatar(newMember);
    const nickname = (member) => member?.nickname ?? member?.user?.username ?? 'None';
    const changes = [
        ...optionalField(oldMember?.nickname !== newMember?.nickname, 'Nickname Changed', `${nickname(oldMember)} → ${nickname(newMember)}`, false),
        ...optionalField(oldAvatar !== newAvatar, 'Server Avatar Changed', avatarChangeValue(oldAvatar, newAvatar), false),
    ];
    if (!changes.length) return;

    await post(newMember?.guild ?? oldMember?.guild, {
        color: '#9b59b6',
        title: 'Member Profile Updated',
        actor: newMember?.user ?? oldMember?.user,
        thumbnail: newAvatar,
        fields: [field('User', userDisplay(newMember ?? oldMember)), timeField(), ...changes],
    });
}

async function logUserProfileUpdate(client, oldUser, newUser) {
    if (!client?.guilds?.cache?.size) return;

    const ignoredAvatar = IGNORED_GLOBAL_AVATAR_USER_IDS.has(newUser?.id);
    const oldAvatar = userAvatar(oldUser);
    const newAvatar = userAvatar(newUser);
    const oldGlobal = oldUser?.globalName ?? null;
    const newGlobal = newUser?.globalName ?? null;
    const changes = [
        ...optionalField(oldUser?.username !== newUser?.username, 'Username Changed', `${oldUser?.username ?? 'Unknown'} → ${newUser?.username ?? 'Unknown'}`, false),
        ...optionalField(oldGlobal !== newGlobal, 'Global Display Name Changed', `${oldGlobal ?? 'None'} → ${newGlobal ?? 'None'}`, false),
        ...optionalField(oldAvatar !== newAvatar && !ignoredAvatar, 'Global Avatar Changed', avatarChangeValue(oldAvatar, newAvatar), false),
    ];
    if (!changes.length) return;

    for (const guild of client.guilds.cache.values()) {
        if (!guild.members.cache.has(newUser.id)) continue;
        await post(guild, {
            color: '#9b59b6',
            title: 'User Profile Updated',
            actor: newUser,
            thumbnail: ignoredAvatar ? null : newAvatar,
            fields: [field('User', userDisplay(newUser)), timeField(), ...changes],
        });
    }
}

async function logSnipeClear(_client, message, author) {
    await post(message?.guild, {
        color: '#a903fc',
        title: 'Snipe Cleared',
        actor: author,
        description: 'Snipe data has been cleared.',
        fields: [
            field('Cleared By', safeTag(author)),
            field('Channel', channelMention(message?.channel)),
            field('Message ID', message?.id ?? 'Unknown'),
            timeField(),
        ],
    });
}

async function logClearMessages(_client, message, author, amount, messagesContent) {
    const guildId = message?.guild?.id ?? 'unknown_guild';
    const channelId = message?.channel?.id ?? 'unknown_channel';
    const file = new AttachmentBuilder(Buffer.from(`${messagesContent ?? ''}\n`, 'utf8'), {
        name: `cleared_${guildId}_${channelId}_${Date.now()}.txt`,
    });

    await post(message?.guild, {
        color: '#03fcb6',
        title: 'Messages Cleared',
        actor: author,
        description: `**Actioned By:** ${safeTag(author)}\n**Channel:** ${message?.channel?.name ?? 'Unknown'}\nCleared messages have been saved to a file.`,
        fields: [field('Amount Cleared', amount ?? 0), field('Cleared By', safeTag(author)), timeField()],
    }, { files: [file] });
}

function moderationLog(color, title, byLabel) {
    return (guild, target, moderator, extraFields = []) => post(guild, {
        color,
        title,
        actor: moderator,
        fields: [userField(target), ...(byLabel ? [field(byLabel, safeTag(moderator))] : []), ...extraFields, timeField()],
    });
}

const banLog = moderationLog('#ff0000', 'User Banned', 'Banned By');
const unbanLog = moderationLog('#00ff00', 'User Unbanned', 'Unbanned By');
const kickLog = moderationLog('#ffa500', 'User Kicked', 'Kicked By');
const timeoutLog = moderationLog('#ffa500', 'Time Out', 'Timed Out By');
const untimeoutLog = moderationLog('#43b581', 'User Untimed Out', 'Untimed Out By');
const warnLog = moderationLog('#ffcc00', 'User Warned', 'Warned By');
const unwarnLog = moderationLog('#43b581', 'Warning Removed', 'Removed By');
const jailLog = moderationLog('#ff4444', 'User Jailed', 'Jailed By');
const unjailLog = moderationLog('#43b581', 'User Unjailed', null);

const reasonField = (reason) => field('Reason', truncate(reason), false);

const logBan = (_client, guild, target, moderator, reason = 'No reason specified') => banLog(guild, target, moderator, [reasonField(reason)]);
const logUnban = (_client, guild, user, author) => unbanLog(guild, user, author);
const logKick = (_client, guild, user, author, reason = 'No reason specified') => kickLog(guild, user, author, [reasonField(reason)]);
const logUntimeout = (_client, guild, user, author, reason = 'No reason specified') => untimeoutLog(guild, user, author, [reasonField(reason)]);

function logTimeout(_client, guild, user, author, reason = 'No reason specified', duration = 'Unknown') {
    return timeoutLog(guild, user, author, [field('Duration', duration), reasonField(reason)]);
}

function logWarn(_client, guild, user, author, reason = 'No reason specified', warnCount = null) {
    return warnLog(guild, user, author, [reasonField(reason), ...optionalField(warnCount != null, 'Total Warnings', warnCount)]);
}

function logUnwarn(_client, guild, user, author, removedCount = 1, newCount = null, note = null, removedMode = null) {
    return unwarnLog(guild, user, author, [
        field('Warnings Removed', removedCount ?? 0),
        ...optionalField(newCount != null, 'Total Warnings Now', newCount),
        ...optionalField(removedMode, 'Removal Mode', removedMode),
        ...optionalField(note, 'Note', String(note).slice(0, 1024), false),
    ]);
}

async function logJail(_client, guild, target, moderator, duration = null) {
    const durationText = duration ?? 'Indefinite';
    await jailLog(guild, target, moderator, [field('Duration', durationText)]);
    await dm(target, new EmbedBuilder()
        .setColor('#ff4444')
        .setTitle(`You have been jailed in ${guild.name}`)
        .addFields(field('Duration', durationText), field('Jailed By', safeTag(moderator)), timeField())
        .setTimestamp());
}

async function logUnjail(_client, guild, target, moderator, expired = false) {
    const reason = expired ? 'Sentence expired' : `Unjailed by ${safeTag(moderator)}`;
    await unjailLog(guild, target, moderator, [field('Reason', reason)]);
    await dm(target, new EmbedBuilder()
        .setColor('#43b581')
        .setTitle(`You have been unjailed in ${guild.name}`)
        .addFields(field('Reason', reason), timeField())
        .setTimestamp());
}

async function logTicketEvent(guild, embed) {
    await send(await modlogChannel(guild), { embeds: [embed] });
}

module.exports = {
    logTicketEvent,
    logMessageDeletion,
    logMessageEdit,
    logSnipeClear,
    logUnban,
    logBan,
    logKick,
    logClearMessages,
    logTimeout,
    logUntimeout,
    logWarn,
    logUnwarn,
    logJail,
    logUnjail,
    logMemberJoin,
    logMemberLeave,
    logChannelCreate,
    logChannelDelete,
    logRoleCreate,
    logRoleUpdate,
    logMemberRoleUpdate,
    logMemberProfileUpdate,
    logUserProfileUpdate,
};
