const path = require('path');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType,
    EmbedBuilder,
    MessageFlags,
    PermissionFlagsBits,
} = require('discord.js');
const { readJson, updateJson } = require('../jsonStore');
const { DATA_DIR } = require('../paths');
const { ok } = require('../ui');

const BIRTHDAYS_PATH = path.join(DATA_DIR, 'birthdays.json');
const CONFIG_PATH = path.join(DATA_DIR, 'birthdayConfig.json');
const SMIRK = '<:smirk2:1498272372539785286>';
const PAGE_SIZE = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

const DATE_REGEX = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/;
const TZ_REGEX = /^(?:GMT|UTC)?([+-])?(\d{1,2})(?::?([0-5]\d))?$/i;

const pad2 = (n) => String(n).padStart(2, '0');
const birthdayKey = (guildId, userId) => `${guildId}:${userId}`;

async function readObject(file) {
    const data = await readJson(file, {}).catch(() => ({}));
    return data && typeof data === 'object' ? data : {};
}

const loadBirthdays = () => readObject(BIRTHDAYS_PATH);
const loadConfig = () => readObject(CONFIG_PATH);
const updateBirthdays = (mutate) => updateJson(BIRTHDAYS_PATH, {}, mutate);

function ordinal(n) {
    const lastTwo = n % 100;
    if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
    return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th'}`;
}

function isValidDate(month, day, year) {
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function parseBirthdayDate(input) {
    const match = String(input ?? '').match(DATE_REGEX);
    if (!match) return null;

    const month = Number(match[1]);
    const day = Number(match[2]);
    const year = match[3] ? Number(match[3]) : null;
    if (month < 1 || month > 12 || !day || !isValidDate(month, day, year ?? 2000)) return null;

    return { month, day, year, hasYear: year !== null };
}

function parseTimezone(input) {
    const match = String(input ?? '').match(TZ_REGEX);
    if (!match) return null;

    const sign = match[1] ?? '+';
    const hours = Number(match[2]);
    const minutes = match[3] ? Number(match[3]) : 0;
    if (hours > 14 || (hours === 14 && minutes !== 0)) return null;

    return {
        offsetMinutes: (hours * 60 + minutes) * (sign === '-' ? -1 : 1),
        display: `GMT${sign}${pad2(hours)}${minutes ? `:${pad2(minutes)}` : ''}`,
    };
}

function formatBirthday(birthday, { withYear = false } = {}) {
    const monthName = new Date(2000, birthday.month - 1, birthday.day).toLocaleString('en-US', { month: 'long' });
    const text = `${monthName} ${ordinal(birthday.day)}`;
    return withYear && birthday.year ? `${text}, ${birthday.year}` : text;
}

async function setBirthday({ guildId, user, dateInput, timezoneInput, timezoneHelp = '' }) {
    const birthday = parseBirthdayDate(dateInput);
    if (!birthday) return { error: 'Invalid birthday format. Use `MM/DD/YYYY` or `MM/DD`.' };

    const timezone = parseTimezone(timezoneInput);
    if (!timezone) return { error: `Invalid timezone. Use a GMT offset like \`GMT-5\`, \`GMT+1\`, \`-8\`, or \`+05:30\`.${timezoneHelp}` };

    await updateBirthdays((all) => {
        all[birthdayKey(guildId, user.id)] = {
            guildId,
            userId: user.id,
            username: user.tag,
            ...birthday,
            timezone: timezone.display,
            timezoneOffsetMinutes: timezone.offsetMinutes,
            updatedAt: new Date().toISOString(),
        };
    });

    return { content: `✅ Birthday saved as **${formatBirthday(birthday, { withYear: true })}** with timezone **${timezone.display}**.` };
}

async function removeBirthday(guildId, userId) {
    let removed = false;
    await updateBirthdays((all) => {
        const key = birthdayKey(guildId, userId);
        removed = Boolean(all[key]);
        delete all[key];
    });
    return removed
        ? { content: '✅ Your birthday has been removed from this server.' }
        : { error: 'You do not have a birthday saved in this server.' };
}

async function userBirthday(guildId, user) {
    const birthday = (await loadBirthdays())[birthdayKey(guildId, user.id)];
    return birthday
        ? { content: `${user}'s birthday is on **${formatBirthday(birthday, { withYear: true })}**.` }
        : { error: `${user} does not have a birthday set up in this server.` };
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

function nextOccurrence(birthday, now) {
    const today = startOfDay(now);
    const thisYear = new Date(now.getFullYear(), birthday.month - 1, birthday.day);
    return thisYear >= today ? thisYear : new Date(now.getFullYear() + 1, birthday.month - 1, birthday.day);
}

function buildPages(serverBirthdays, guild) {
    const now = new Date();
    const today = startOfDay(now);
    const upcoming = serverBirthdays
        .map((birthday) => {
            const nextDate = nextOccurrence(birthday, now);
            return { ...birthday, nextDate, daysUntil: Math.round((nextDate - today) / DAY_MS) };
        })
        .filter((b) => b.daysUntil >= 0 && b.daysUntil <= 365)
        .sort((a, b) => (a.nextDate - b.nextDate) || String(a.userId).localeCompare(String(b.userId)));

    const chunks = [];
    for (let i = 0; i < upcoming.length; i += PAGE_SIZE) chunks.push(upcoming.slice(i, i + PAGE_SIZE));
    if (!chunks.length) chunks.push([]);

    return chunks.map((chunk, index) => {
        const description = chunk.length
            ? chunk.map((b, i) => {
                const daysText = b.daysUntil === 0 ? 'today' : `in ${b.daysUntil} day${b.daysUntil === 1 ? '' : 's'}`;
                return `**${index * PAGE_SIZE + i + 1}.** <@${b.userId}> — **${formatBirthday(b)}** (${daysText})`;
            }).join('\n')
            : 'No birthdays have been set in this server yet.';

        return new EmbedBuilder()
            .setColor('#ff9ad5')
            .setTitle(`Upcoming Birthdays in ${guild.name}`)
            .setDescription(description)
            .setFooter({ text: `Page ${index + 1} of ${chunks.length}` })
            .setTimestamp();
    });
}

function pageButtons(page, totalPages) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('birthdays_prev').setEmoji('⬅').setStyle(ButtonStyle.Secondary).setDisabled(page <= 0),
        new ButtonBuilder().setCustomId('birthdays_next').setEmoji('➡').setStyle(ButtonStyle.Secondary).setDisabled(page >= totalPages - 1)
    );
}

async function sendBirthdayList({ guild, ownerId, send }) {
    const all = await loadBirthdays();
    const pages = buildPages(Object.values(all).filter((b) => b.guildId === guild.id), guild);
    let page = 0;

    const reply = await send({
        embeds: [pages[page]],
        components: pages.length > 1 ? [pageButtons(page, pages.length)] : [],
    });
    if (pages.length <= 1) return;

    const collector = reply.createMessageComponentCollector({ time: 120_000 });
    collector.on('collect', (button) => {
        if (button.user.id !== ownerId) {
            return button.reply({ content: 'Only the person who ran this command can use these buttons.', flags: MessageFlags.Ephemeral });
        }
        if (button.customId === 'birthdays_prev') page = Math.max(page - 1, 0);
        if (button.customId === 'birthdays_next') page = Math.min(page + 1, pages.length - 1);
        return button.update({ embeds: [pages[page]], components: [pageButtons(page, pages.length)] });
    });
    collector.on('end', () => reply.edit({ components: [] }).catch(() => null));
}

function setupPermissionError(member) {
    if (!member.permissions.has(PermissionFlagsBits.ManageGuild) || !member.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return `You need the \`Manage Server\` and \`Manage Roles\` permissions to use this command. ${SMIRK}`;
    }
    const me = member.guild.members.me;
    if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) {
        return `I need the \`Manage Roles\` permission to create and give out the birthday role. ${SMIRK}`;
    }
    if (!me.permissions.has(PermissionFlagsBits.ManageChannels)) {
        return `I need the \`Manage Channels\` permission to create the birthday announcement channel. ${SMIRK}`;
    }
    return null;
}

async function setupBirthdays({ guild, moderator, alreadyConfiguredHint }) {
    const existing = (await loadConfig())[guild.id] ?? {};
    if (existing.roleId || existing.channelId) {
        return { error: `Birthday system is already configured. ${alreadyConfiguredHint} ${SMIRK}` };
    }

    const reason = `Birthday system setup by ${moderator.tag}`;
    const role = await guild.roles.create({ name: 'Birthday', color: '#ff9ad5', reason });
    const channel = await guild.channels.create({
        name: 'birthdays',
        type: ChannelType.GuildText,
        reason,
        permissionOverwrites: [{
            id: guild.roles.everyone.id,
            deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.CreatePublicThreads, PermissionFlagsBits.CreatePrivateThreads],
        }],
    });

    await updateJson(CONFIG_PATH, {}, (all) => {
        all[guild.id] = { roleId: role.id, channelId: channel.id, updatedAt: new Date().toISOString() };
    });

    return { content: `${ok('Birthday system is set up!\n')}Birthday role: ${role}\nBirthday announcement channel: ${channel}` };
}

module.exports = {
    BIRTHDAYS_PATH,
    CONFIG_PATH,
    ordinal,
    loadBirthdays,
    loadConfig,
    updateBirthdays,
    parseBirthdayDate,
    parseTimezone,
    formatBirthday,
    setBirthday,
    removeBirthday,
    userBirthday,
    sendBirthdayList,
    setupPermissionError,
    setupBirthdays,
};
