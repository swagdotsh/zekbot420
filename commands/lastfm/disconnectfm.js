
const { sql } = require('../../db');
const { forgetLinkedUsername } = require('../../features/lastfm');
const { fail } = require('../../ui');

module.exports = {
    name: 'disconnectfm',
    aliases: ['unlinkfm', 'unfm', 'disconnectlastfm', 'unlinklastfm'    ],
    async execute(message) {
        const rows = await sql`SELECT lastfm_username FROM lastfm_connections WHERE discord_id = ${message.author.id}`

        if (!rows[0]) return message.reply(fail("You don't have a last.fm account linked!"))

        await sql`DELETE FROM lastfm_connections WHERE discord_id = ${message.author.id}`
        forgetLinkedUsername(message.author.id)

        message.reply(`✅ Disconnected your last.fm account (**${rows[0].lastfm_username}**).`)
    }
}