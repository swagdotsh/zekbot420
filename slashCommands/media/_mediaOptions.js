const { isImage, isAudioOrVideo, recentInChannel } = require('../../features/mediaInput');

const KINDS = {
    image: { test: isImage, missing: 'Attach an image, give me a link, or use this right after someone posts one.' },
    media: { test: isAudioOrVideo, missing: 'Attach a video or audio file, give me a link, or use this right after someone posts one.' },
};

async function pickMedia(interaction, kind) {
    const attachment = interaction.options.getAttachment('file');
    if (attachment) {
        return { url: attachment.url, name: attachment.name, size: attachment.size, contentType: attachment.contentType, duration: attachment.duration ?? null };
    }
    const link = interaction.options.getString('link')?.trim();
    if (link) {
        if (!/^https?:\/\//i.test(link)) return null;
        return { url: link, name: link.split('/').pop().split('?')[0] || 'file', size: null, contentType: null, duration: null };
    }
    return interaction.channel ? recentInChannel(interaction.channel, KINDS[kind].test) : null;
}

module.exports = { KINDS, pickMedia };
