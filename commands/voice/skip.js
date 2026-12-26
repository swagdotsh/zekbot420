const { skipCurrent, voiceChannelBlocker } = require('../../musicPlayer');
const { fail } = require('../../ui');

function getTrackName(track) {
    if (!track) return 'track';
    if (track.title && track.uploader) return ""+track.title+" - "+track.uploader;
    return track.attachment?.name || track.title || 'track';
}

module.exports = {
    name: 'skip',
    aliases: ['next', 'forward', 'nt', 'nexttrack'],
    async execute(message) {
        const session = message.client.voiceSessions?.get(message.guild.id);
        if (!session || !session.current) {
            return message.reply(fail('Nothing is currently playing to skip.'));
        }
        const blocked = voiceChannelBlocker(message.member, session);
        if (blocked) return message.reply(blocked);

        const currentName = getTrackName(session.current);
        const nextName = getTrackName(session.queue?.[0]);

        skipCurrent(session);

        if (session.queue?.[0]) {
            return message.reply(`⏭ Skipped **${currentName}**. Next up: **${nextName}**`);
        }

        return message.reply(`⏭ Skipped **${currentName}**. Queue is now empty.`);
    }
};