const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');

const TIMEOUT_MS = 10000;
const NAME = /^\w{1,16}$/;
const UUID = /^[0-9a-f]{32}$/i;

async function getJson(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: 'application/json' } });
    if (response.status === 204 || response.status === 404) return null;
    if (!response.ok) throw new Error(`Mojang ${response.status}`);
    return response.json();
}

const dashed = (id) => id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');

async function profile(input) {
    const text = String(input ?? '').trim().replace(/^@/, '');
    const fromLink = text.match(/namemc\.com\/profile\/([\w-]+)/i)?.[1]?.split('.')[0];
    const query = (fromLink ?? text).replace(/-/g, '');

    let uuid = UUID.test(query) ? query : null;
    if (!uuid) {
        if (!NAME.test(query)) return { error: 'Give a Minecraft username (Java Edition), UUID or NameMC link.' };
        const found = await getJson(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(query)}`);
        if (!found?.id) return { error: `There's no Minecraft Java account called **${query}**.` };
        uuid = found.id;
    }

    const session = await getJson(`https://sessionserver.mojang.com/session/minecraft/profile/${uuid}`);
    if (!session) return { error: 'I couldn\'t find that Minecraft account.' };

    let textures = {};
    try {
        const raw = session.properties?.find((p) => p.name === 'textures')?.value;
        textures = raw ? JSON.parse(Buffer.from(raw, 'base64').toString('utf8')).textures ?? {} : {};
    } catch {
        textures = {};
    }

    const namemc = `https://namemc.com/profile/${dashed(uuid)}`;
    const skinModel = textures.SKIN?.metadata?.model === 'slim' ? 'Slim (Alex)' : 'Classic (Steve)';
    const embed = new EmbedBuilder()
        .setColor(0x62b47a)
        .setAuthor({ name: 'Minecraft', iconURL: 'https://www.minecraft.net/etc.clientlibs/minecraftnet/clientlibs/clientlib-site/resources/favicon.ico' })
        .setTitle(session.name)
        .setURL(namemc)
        .setThumbnail(`https://mc-heads.net/avatar/${uuid}/128`)
        .setImage(`https://mc-heads.net/body/${uuid}/240`)
        .addFields(
            { name: 'UUID', value: `\`${dashed(uuid)}\`` },
            { name: 'Skin', value: textures.SKIN ? `[${skinModel}](${textures.SKIN.url})` : 'Default', inline: true },
            { name: 'Cape', value: textures.CAPE ? `[Has a cape](${textures.CAPE.url})` : 'None', inline: true },
        )
        .setFooter({ text: 'Java Edition' });

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('NameMC').setURL(namemc),
        ...(textures.SKIN ? [new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Download skin').setURL(textures.SKIN.url)] : []),
    );
    return { embeds: [embed], components: [buttons] };
}

module.exports = { profile };
