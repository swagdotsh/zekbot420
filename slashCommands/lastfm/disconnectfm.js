const { SlashCommandBuilder } = require('discord.js');

const { sql } = require('../../db');
const { forgetLinkedUsername } = require('../../features/lastfm');
const { fail } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('disconnectfm')
        .setDescription('Disconnect your last.fm account from Discord')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2),

    async execute(interaction) {
        await interaction.deferReply();

        const rows = await sql`SELECT lastfm_username FROM lastfm_connections WHERE discord_id = ${interaction.user.id}`

        if (!rows[0]) {
            return interaction.editReply(fail("You don't have a last.fm account linked!"));
        }

        await sql`DELETE FROM lastfm_connections WHERE discord_id = ${interaction.user.id}`
        forgetLinkedUsername(interaction.user.id);

        return interaction.editReply(`✅ Disconnected your last.fm account (**${rows[0].lastfm_username}**).`);
    }
};

