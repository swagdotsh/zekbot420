const UNIT_MS = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
    w: 7 * 24 * 60 * 60 * 1000,
};

function parseSimpleDuration(input, units = 'mhd') {
    const match = String(input ?? '').match(/^(\d+)([a-z])$/);
    if (!match || !units.includes(match[2])) return null;
    return Number(match[1]) * UNIT_MS[match[2]];
}

function formatLargestUnit(ms) {
    for (const unit of ['d', 'h']) {
        const amount = Math.floor(ms / UNIT_MS[unit]);
        if (amount > 0) return `${amount}${unit}`;
    }
    return `${Math.floor(ms / UNIT_MS.m)}m`;
}

module.exports = { UNIT_MS, parseSimpleDuration, formatLargestUnit };
