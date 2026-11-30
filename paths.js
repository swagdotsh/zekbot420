const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

function guildDir(guildId) {
    const id = String(guildId);
    if (!/^\d{1,25}$/.test(id)) throw new Error(`Invalid guild ID: ${id}`);
    return path.join(DATA_DIR, id);
}
const guildFile = (guildId, name) => path.join(guildDir(guildId), name);

module.exports = {
    DATA_DIR,
    ASSETS_DIR: path.join(__dirname, 'assets'),
    guildDir,
    guildFile,
};
