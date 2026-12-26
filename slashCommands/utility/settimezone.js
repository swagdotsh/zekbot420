const path = require('path');
const { updateJson } = require('../../jsonStore');
const { DATA_DIR: PROJECT_DATA_DIR } = require('../../paths');
const {
    SlashCommandBuilder,
    InteractionContextType,
    MessageFlags
} = require('discord.js');
const { fail } = require('../../ui');

const DATA_DIR = PROJECT_DATA_DIR;
const TIMEZONES_PATH = path.join(DATA_DIR, 'userTimezones.json');

const TZ_REGEX = /^(?:GMT|UTC)?([+-])?(\d{1,2})(?::?([0-5]\d))?$/i;

function parseTimezone(input) {
    const match = input.match(TZ_REGEX);
    if (!match) return null;

    const sign = match[1] ?? '+';
    const hours = Number(match[2]);
    const minutes = match[3] ? Number(match[3]) : 0;

    if (hours > 14) return null;
    if (hours === 14 && minutes !== 0) return null;

    const offsetMinutes = (hours * 60 + minutes) * (sign === '-' ? -1 : 1);

    return {
        input,
        offsetMinutes,
        display: `GMT${sign}${String(hours).padStart(2, '0')}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`,
    };
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('set')
        .setDescription('Set your personal bot preferences')
        .setContexts(
            InteractionContextType.Guild,
            InteractionContextType.BotDM,
            InteractionContextType.PrivateChannel
        )
        .setIntegrationTypes(0, 1)
        .addSubcommand((subcommand) =>
            subcommand
                .setName('timezone')
                .setDescription('Set your timezone')
                .addStringOption((option) =>
                    option
                        .setName('timezone')
                        .setDescription('Your GMT timezone, like GMT-5, GMT+1, -8, or +05:30')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const timezoneInput = interaction.options.getString('timezone', true).trim();
        const timezone = parseTimezone(timezoneInput);

        if (!timezone) {
            return interaction.reply({
                content:
                    fail('Invalid timezone. Use a GMT offset like `GMT-5`, `GMT+1`, `-8`, or `+05:30`.'),
                flags: MessageFlags.Ephemeral,
            });
        }

        const userId = interaction.user.id;

        await updateJson(TIMEZONES_PATH, {}, (timezones) => {
            timezones[userId] = {
                userId,
                username: interaction.user.tag,
                timezone: timezone.display,
                timezoneOffsetMinutes: timezone.offsetMinutes,
                updatedAt: new Date().toISOString(),
            };
        });

        return interaction.reply({
            content: `✅ Your timezone has been saved as **${timezone.display}**.`,
            flags: MessageFlags.Ephemeral,
        });
    },
};