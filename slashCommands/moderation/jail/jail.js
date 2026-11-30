const { SlashCommandBuilder, PermissionFlagsBits, InteractionContextType } = require('discord.js');
const { jail, parseJailDuration } = require('../../../features/jail');
const { respond } = require('../../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('jail')
        .setDescription('Jail a member')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
        .addUserOption((opt) => opt.setName('user').setDescription('The user to jail').setRequired(true))
        .addStringOption((opt) => opt.setName('duration').setDescription('Optional duration, for example 10m, 2h, 1d').setRequired(false)),

    async execute(interaction) {
        const target = interaction.options.getMember('user');
        if (!target) return respond(interaction, { error: 'Could not find that user.' });

        const durationArg = interaction.options.getString('duration');
        const durationMs = durationArg ? parseJailDuration(durationArg) : null;
        if (durationArg && !durationMs) return respond(interaction, { error: 'Invalid duration. Use something like `10m`, `2h`, or `1d`.' });

        return respond(interaction, await jail({
            guild: interaction.guild,
            moderator: interaction.member,
            target,
            durationMs,
            setupHint: '`/setup jail`',
        }));
    },
};
