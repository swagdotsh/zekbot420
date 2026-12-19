const { SlashCommandBuilder } = require('discord.js');
const { userInfoReply } = require('../../features/lookups');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('userinfo')
        .setDescription('Account age, join date, roles and more about someone')
        .addUserOption((opt) => opt.setName('user').setDescription('Who to look up (default: you)')),

    async execute(interaction) {
        const user = interaction.options.getUser('user') ?? interaction.user;
        return interaction.reply(await userInfoReply(user, interaction.guild));
    },
};
