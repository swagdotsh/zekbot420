const { defineGroup } = require('../../commandGroup');

module.exports = defineGroup({
    name: 'bot',
    description: 'About zekbot420: info, latency, status, uptime and donating',
    children: [
        { name: 'donate', module: require('../information/donate') },
        { name: 'info', module: require('../information/info') },
        { name: 'ping', module: require('../utility/ping') },
        { name: 'status', module: require('../information/status') },
        { name: 'uptime', module: require('../information/uptime') },
    ],
});
