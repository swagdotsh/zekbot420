const { EmbedBuilder } = require('discord.js');
const { fail } = require('../../ui');

function getTrackName(track) {
    if (!track) return 'Unknown track';
    if (track.title && track.uploader) return `${track.title} - ${track.uploader}`;
    return track.attachment?.name || track.title || 'Unknown track';
}

function getTrackExtra(track) {
    const parts = [];

    if (track?.durationRaw && track.durationRaw !== 'Unknown') {
        parts.push("`"+track.durationRaw+"`");
    }

    const sourceLabels = { soundcloud: 'SoundCloud', spotify: 'Spotify' };
    if (sourceLabels[track?.sourceType]) {
        parts.push(sourceLabels[track.sourceType]);
    }

    return parts.length ? ` ${parts.join(' • ')}` : '';
}

function buildQueueEmbed(session) {
        const current = session.current;
        const upcoming = session.queue || [];

        const lines = upcoming.slice(0, 10).map((item, idx) => {
            const name = getTrackName(item);
            const extra = getTrackExtra(item);
            const by = item?.requestedBy || 'Unknown';
            return `**${idx + 1}.** ${name}${extra} - requested by ${by}`;
        });

        const shown = [];
        let length = 0;
        for (const line of lines) {
            const clipped = line.length > 300 ? `${line.slice(0, 299)}…` : line;
            if (length + clipped.length + 1 > 1024) break;
            shown.push(clipped);
            length += clipped.length + 1;
        }

        const embed = new EmbedBuilder()
            .setColor(0x3a7ebf)
            .setTitle('Queue')
            .addFields(
                {
                    name: 'Now Playing',
                    value: current
                        ? `**${getTrackName(current).slice(0, 700)}**${getTrackExtra(current)}\nRequested by: ${current.requestedBy || 'Unknown'}`
                        : 'Nothing'
                },
                {
                    name: "Up Next ("+upcoming.length+")",
                    value: shown.length ? shown.join('\n') : 'No queued tracks'
                },
                {
                    name: 'Loop',
                    value: "`" + (session.loopMode || 'off') + "`",
                    inline: true
                }
            )
            .setFooter({ text: upcoming.length > shown.length ? `Showing first ${shown.length} of ${upcoming.length}` : `Total queued: ${upcoming.length}` })
            .setTimestamp();

        if (current?.thumbnail) {
            embed.setThumbnail(current.thumbnail);
        }

        return embed;
}

module.exports = {
    name: 'queue',
    aliases: ['q'],
    buildQueueEmbed,
    async execute(message) {
        const session = message.client.voiceSessions?.get(message.guild.id);
        if (!session || session.mode === 'tts') return message.reply(fail('There is no active queue right now.'));

        if (!session.current && !session.queue?.length) {
            return message.reply(fail('Queue is empty.'));
        }

        return message.reply({ embeds: [buildQueueEmbed(session)] });
    }
};