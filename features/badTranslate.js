const { EmbedBuilder } = require('discord.js');
const { LANGUAGES, detectLanguage, translateText } = require('../libretranslate');

const MAX_WORDS = 30;

function validate({ source, target, text }, suffix = '') {
    if (!text) return `No text to badly translate.${suffix}`;
    if (source !== 'auto' && !LANGUAGES.has(source)) return `Invalid source language code: \`${source}\``;
    if (!LANGUAGES.has(target)) return `Invalid destination language code: \`${target}\``;
    if (text.trim().split(/\s+/).length > MAX_WORDS) return `Keep it under ${MAX_WORDS} words please!${suffix}`;
    return null;
}

async function mangle({ source, target, text }) {
    try {
        const from = source === 'auto' ? await detectLanguage(text) : source;
        const pieces = await Promise.all((text.match(/\S+\s*/g) || []).map(async (piece) => {
            const [, word, spacing] = piece.match(/^(\S+)(\s*)$/);
            return `${await translateText(word, from, target).catch(() => word)}${spacing}`;
        }));
        return {
            embeds: [new EmbedBuilder()
                .setColor('#ff6b6b')
                .setAuthor({ name: '🤓 Bad Translation' })
                .addFields(
                    { name: `Original (${from})`, value: text.slice(0, 1024) },
                    { name: `Bad (${target})`, value: pieces.join('').slice(0, 1024) }
                )],
        };
    } catch (err) {
        console.error('Bad translate failed:', err.response?.data || err.message || err);
        return { error: 'Something went wrong while mangling. The language code might be invalid or the service is down.' };
    }
}

module.exports = { validate, mangle };
