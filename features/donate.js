const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

const KOFI_URL = 'https://ko-fi.com/zekkie';

function donateReply() {
    return {
        content:
            '# Support zekbot420\n' +
            'zekbot420 is 100% free and open-source. There are no paid tiers, no premium features and no ads.\n' +
            'I build and run it in my free time and don\'t get paid for it, so if it\'s helped you or your server, a tip on Ko-fi goes a long way toward keeping it online.\n' +
            '-# Can\'t donate? Starring the [repository](https://github.com/swagdotsh/zekbot420) or telling a friend helps too.',
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Donate on Ko-fi').setURL(KOFI_URL),
            new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Source code').setURL('https://github.com/swagdotsh/zekbot420'),
        )],
        allowedMentions: { parse: [] },
    };
}

module.exports = { donateReply, KOFI_URL };
