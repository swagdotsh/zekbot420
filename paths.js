const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');

const guildDir = (guildId) => path.join(DATA_DIR, String(guildId));
const guildFile = (guildId, name) => path.join(guildDir(guildId), name);

module.exports = {
    DATA_DIR,
    ASSETS_DIR: path.join(__dirname, 'assets'),
    guildDir,
    guildFile,
};
