const { SlashCommandBuilder } = require('discord.js');
const { EMOTES, emoteReply } = require('../../roleplay');
const { respond } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('emote')
        .setDescription('Show how you feel with an anime GIF')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addStringOption((opt) => opt.setName('feeling').setDescription('What you\'re doing').setRequired(true)
            .addChoices(...Object.entries(EMOTES).map(([value, text]) => ({ name: `${value} (${text})`.slice(0, 100), value })))),

    async execute(interaction) {
        return respond(interaction, await emoteReply(interaction.options.getString('feeling', true), {
            user: interaction.user,
            member: interaction.member?.displayName ? interaction.member : null,
        }));
    },
};
