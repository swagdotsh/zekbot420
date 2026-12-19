const sharp = require('sharp');

const WIDTH = 900;
const HEIGHT = 380;
const PAD = { top: 56, right: 24, bottom: 48, left: 64 };
const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

const escapeXml = (text) => String(text).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

function niceMax(value) {
    if (value <= 0) return 1;
    const magnitude = 10 ** Math.floor(Math.log10(value));
    for (const step of [1, 2, 2.5, 5, 10]) if (step * magnitude >= value) return step * magnitude;
    return 10 * magnitude;
}

function shortDate(key) {
    const date = new Date(`${key}T00:00:00Z`);
    return `${date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${date.getUTCDate()}`;
}

async function barChart({ title, days, series, formatValue = (n) => COMPACT.format(n) }) {
    const plotWidth = WIDTH - PAD.left - PAD.right;
    const plotHeight = HEIGHT - PAD.top - PAD.bottom;
    const maxValue = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
    const slot = plotWidth / days.length;
    const groupWidth = Math.max(2, slot * 0.72);
    const barWidth = groupWidth / series.length;
    const labelEvery = Math.ceil(days.length / 10);
    const parts = [];

    parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" rx="14" fill="#1e1f22"/>`);
    parts.push(`<text x="${PAD.left}" y="34" font-family="sans-serif" font-size="20" font-weight="700" fill="#f2f3f5">${escapeXml(title)}</text>`);

    series.forEach((s, i) => {
        const x = WIDTH - PAD.right - (series.length - i) * 130;
        parts.push(`<rect x="${x}" y="22" width="12" height="12" rx="3" fill="${s.color}"/>`);
        parts.push(`<text x="${x + 18}" y="33" font-family="sans-serif" font-size="13" fill="#b5bac1">${escapeXml(s.label)}</text>`);
    });

    for (let i = 0; i <= 4; i++) {
        const value = (maxValue / 4) * i;
        const y = PAD.top + plotHeight - (plotHeight / 4) * i;
        parts.push(`<line x1="${PAD.left}" x2="${WIDTH - PAD.right}" y1="${y}" y2="${y}" stroke="#3f4147" stroke-width="1"/>`);
        parts.push(`<text x="${PAD.left - 10}" y="${y + 4}" text-anchor="end" font-family="sans-serif" font-size="12" fill="#949ba4">${escapeXml(formatValue(value))}</text>`);
    }

    days.forEach((day, d) => {
        const groupX = PAD.left + d * slot + (slot - groupWidth) / 2;
        series.forEach((s, i) => {
            const value = s.values[d] ?? 0;
            const height = (value / maxValue) * plotHeight;
            if (height <= 0) return;
            const y = PAD.top + plotHeight - height;
            parts.push(`<rect x="${(groupX + i * barWidth).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, barWidth - 1).toFixed(1)}" height="${height.toFixed(1)}" rx="${Math.min(3, barWidth / 3).toFixed(1)}" fill="${s.color}"/>`);
        });
        if (d % labelEvery === 0 || d === days.length - 1) {
            parts.push(`<text x="${(PAD.left + d * slot + slot / 2).toFixed(1)}" y="${HEIGHT - PAD.bottom + 22}" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#949ba4">${escapeXml(shortDate(day))}</text>`);
        }
    });

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${parts.join('')}</svg>`;
    return sharp(Buffer.from(svg)).png().toBuffer();
}

module.exports = { barChart, shortDate };
