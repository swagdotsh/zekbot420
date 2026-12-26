const { ordinal, loadBirthdays, loadConfig, updateBirthdays } = require('../features/birthdays');

let birthdayLoopStarted = false;

function getLocalDateParts(offsetMinutes) {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000;
    const localDate = new Date(utcMs + offsetMinutes * 60_000);

    return {
        year: localDate.getFullYear(),
        month: localDate.getMonth() + 1,
        day: localDate.getDate(),
        hour: localDate.getHours(),
        minute: localDate.getMinutes(),
    };
}

function isBirthdayToday(birthday, localDate) {
    const leapYear = new Date(localDate.year, 1, 29).getMonth() === 1;
    const day = birthday.month === 2 && birthday.day === 29 && !leapYear ? 28 : birthday.day;
    return birthday.month === localDate.month && day === localDate.day;
}

function getAgeText(birthday, localDate) {
    if (!birthday.year) return null;

    const age = localDate.year - birthday.year;
    if (age < 1) return null;

    return ordinal(age);
}

async function handleBirthdayEntry(client, key, birthday, config) {
    const guildConfig = config[birthday.guildId];
    if (!guildConfig?.roleId || !guildConfig?.channelId) return;

    const guild = client.guilds.cache.get(birthday.guildId);
    if (!guild) return;

    const localDate = getLocalDateParts(Number(birthday.timezoneOffsetMinutes ?? 0));
    const birthdayToday = isBirthdayToday(birthday, localDate);
    const celebratedKey = `${localDate.year}-${String(localDate.month).padStart(2, '0')}-${String(localDate.day).padStart(2, '0')}`;

    const member = await guild.members.fetch(birthday.userId).catch(() => null);
    if (!member) return;

    const role = guild.roles.cache.get(guildConfig.roleId);
    if (!role) return;

    if (!birthdayToday) {
        if (member.roles.cache.has(role.id)) {
            await member.roles.remove(role).catch(console.error);
        }

        return;
    }

    if (!member.roles.cache.has(role.id)) {
        await member.roles.add(role).catch(console.error);
    }

    if (birthday.lastCelebratedDate === celebratedKey) return;

    const channel = guild.channels.cache.get(guildConfig.channelId);
    if (!channel) return;

    const ageText = getAgeText(birthday, localDate);

    if (ageText) {
        await channel.send(
            `Everyone wish <@${birthday.userId}> a happy **${ageText}** birthday today! 🥳`
        );
    } else {
        await channel.send(
            `Everyone wish <@${birthday.userId}> a happy birthday today! 🥳`
        );
    }

    await updateBirthdays((all) => {
        if (!all[key]) return;
        all[key].lastCelebratedDate = celebratedKey;
        all[key].lastCelebratedAt = new Date().toISOString();
    });
}

async function checkBirthdays(client) {
    const birthdays = await loadBirthdays();
    const config = await loadConfig();

    for (const [key, birthday] of Object.entries(birthdays)) {
        await handleBirthdayEntry(client, key, birthday, config).catch(console.error);
    }
}

function startBirthdayLoop(client) {
    if (birthdayLoopStarted) return;
    birthdayLoopStarted = true;

    setInterval(() => {
        checkBirthdays(client).catch(console.error);
    }, 60_000);

    checkBirthdays(client).catch(console.error);
}

module.exports = {
    startBirthdayLoop,
};