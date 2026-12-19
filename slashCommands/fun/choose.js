const { SlashCommandBuilder } = require('discord.js');
const { chooseReply } = require('../../features/lookups');
const { respond } = require('../../ui');

const EXTRA = 8;

const builder = new SlashCommandBuilder()
    .setName('choose')
    .setDescription('Can\'t decide? I\'ll pick one for you')
    .setIntegrationTypes(0, 1)
    .setContexts(0, 1, 2)
    .addStringOption((opt) => opt.setName('option1').setDescription('The first choice').setRequired(true).setMaxLength(200))
    .addStringOption((opt) => opt.setName('option2').setDescription('The second choice').setRequired(true).setMaxLength(200));

for (let i = 3; i < 3 + EXTRA; i++) {
    builder.addStringOption((opt) => opt.setName(`option${i}`).setDescription('Another choice').setMaxLength(200));
}

module.exports = {
    data: builder,
    execute(interaction) {
        const options = Array.from({ length: 2 + EXTRA }, (_, i) => interaction.options.getString(`option${i + 1}`)).filter(Boolean);
        return respond(interaction, chooseReply(options));
    },
};
