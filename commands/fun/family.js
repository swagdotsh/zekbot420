const family = require('../../family');
const { currentPrefix } = require('../../prefix');
const { fail } = require('../../ui');

const ACTIONS = ['marry', 'divorce', 'adopt', 'disown', 'runaway', 'partner', 'tree'];

async function targetOf(message, args) {
    const id = message.mentions.users.first()?.id ?? args.find((a) => /^\d{17,20}$/.test(a.replace(/\D/g, '')))?.replace(/\D/g, '');
    return id ? message.client.users.fetch(id).catch(() => null) : null;
}

module.exports = {
    name: 'family',
    aliases: ACTIONS,
    async execute(message, args) {
        const used = message.content.slice((message.prefix ?? '').length).trim().split(/\s+/)[0].toLowerCase();
        const action = used === 'family' ? (ACTIONS.includes(args[0]?.toLowerCase()) ? args.shift().toLowerCase() : 'view') : used;
        const target = await targetOf(message, args);
        const user = message.author;
        let sent = null;
        const io = {
            send: async (payload) => (sent = await message.reply(payload)),
            edit: (payload) => sent.edit(payload),
        };
        const resolve = family.nameResolver(message.client, message.guild);
        const prefix = currentPrefix();
        if (['marry', 'adopt', 'disown'].includes(action) && !target) {
            return message.reply(fail(`Who do you want to ${action}? Like \`${prefix}${action} @user\`.`));
        }

        let result;
        if (action === 'marry') result = await family.marry(io, user, target);
        else if (action === 'adopt') result = await family.adopt(io, user, target);
        else if (action === 'disown') result = await family.disown(user, target);
        else if (action === 'divorce') result = await family.divorce(user);
        else if (action === 'runaway') result = await family.runaway(user);
        else if (action === 'tree') result = await family.tree(target ?? user, resolve);
        else result = await family.profile(target ?? user, resolve);

        if (!result) return;
        return message.reply(result.error ? fail(result.error) : result);
    },
};
