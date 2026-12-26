const { EmbedBuilder } = require('discord.js');

function timeAgo(ms) {
    const seconds = Math.floor(ms / 1000);
    const units = [['day', 86400], ['hour', 3600], ['minute', 60]];
    for (const [name, size] of units) {
        const amount = Math.floor(seconds / size);
        if (amount > 0) return `${amount} ${name}${amount === 1 ? '' : 's'} ago`;
    }
    return `${seconds} second${seconds === 1 ? '' : 's'} ago`;
}

function snipeReply(client, channelId, index = 1) {
    const snipes = client.snipes.get(channelId);
    if (!snipes?.length) return { error: 'No message has been deleted recently in this channel.' };
    if (index < 1 || index > snipes.length) return { error: `Invalid snipe index. Please use a number between 1 and ${snipes.length}.` };

    const snipe = snipes[index - 1];
    const attachments = snipe.attachments ?? [];
    let description = '[No content]';
    if (snipe.content?.length) description = snipe.content;
    else if (attachments.length) description = '*No text content (attachment only)*';

    const embed = new EmbedBuilder()
        .setAuthor({ name: snipe.user.username, iconURL: snipe.user.displayAvatarURL() })
        .setDescription(description)
        .setColor('#a903fc')
        .setFooter({ text: `${index}/${snipes.length} • Deleted ${timeAgo(Date.now() - snipe.timestamp)}` });

    if (attachments.length) {
        embed.addFields({ name: 'Attachments', value: attachments.map((att) => `[${att.name}](${att.url})`).join('\n').slice(0, 1024) });
        const image = attachments.find((att) => att.contentType?.startsWith('image/') ?? /\.(png|jpe?g|gif|webp)$/i.test(att.name ?? ''));
        if (image) embed.setImage(image.url);
    }
    return { embeds: [embed] };
}

module.exports = { snipeReply };
