const { SlashCommandBuilder } = require('discord.js');
const { ACTIONS, actionReply } = require('../../roleplay');
const { respond } = require('../../ui');

const builder = new SlashCommandBuilder()
    .setName('roleplay')
    .setDescription('Hug, kiss, pat and more, with anime GIFs')
    .setIntegrationTypes(0, 1)
    .setContexts(0, 1, 2);

for (const [name, { verb }] of Object.entries(ACTIONS)) {
    const phrase = verb.includes('{target}') ? verb.replace('{target}', 'someone').replace(/,$/, '') : `${verb} someone`;
    const description = `${phrase[0].toUpperCase()}${phrase.slice(1)}`;
    builder.addSubcommand((sub) => sub.setName(name).setDescription(description)
        .addUserOption((opt) => opt.setName('user').setDescription('Who').setRequired(true)));
}

module.exports = {
    data: builder,
    async execute(interaction) {
        const target = interaction.options.getUser('user', true);
        const result = await actionReply(interaction.options.getSubcommand(), {
            user: interaction.user,
            member: interaction.member?.displayName ? interaction.member : null,
            target,
            targetMember: interaction.options.getMember('user')?.displayName ? interaction.options.getMember('user') : null,
            botId: interaction.client.user.id,
        });
        return respond(interaction, result);
    },
};
