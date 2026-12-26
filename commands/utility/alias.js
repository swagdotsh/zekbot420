const aliases = require('../../aliases');
const { currentPrefix } = require('../../prefix');
const { fail } = require('../../ui');

module.exports = {
    name: 'alias',
    aliases: ['aliases'],
    async execute(message, args) {
        const prefix = currentPrefix();
        const action = args.shift()?.toLowerCase();
        const isCommand = (name) => message.client.commands.some((cmd) => cmd.name === name || cmd.aliases?.includes(name));

        if (action === 'add' || action === 'set') {
            const checked = aliases.validate(args.shift(), args.join(' '), isCommand);
            if (checked.error) return message.reply(fail(checked.error));
            const result = await aliases.setAlias(message.author.id, checked.name, checked.command);
            if (result.error) return message.reply(fail(result.error));
            return message.reply(`✅ \`${prefix}${checked.name}\` now runs \`${prefix}${checked.command}\`.`);
        }
        if (action === 'remove' || action === 'delete') {
            const name = args[0]?.toLowerCase();
            if (!name) return message.reply(`Which alias? Like \`${prefix}alias remove np\`.`);
            return message.reply(await aliases.removeAlias(message.author.id, name) ? `✅ Deleted \`${name}\`.` : `You don't have an alias called \`${name}\`.`);
        }

        const mine = Object.entries(await aliases.listAliases(message.author.id));
        if (!mine.length || action) {
            return message.reply(`Make a shortcut with \`${prefix}alias add <name> <command>\`, like \`${prefix}alias add np fm\`. Remove one with \`${prefix}alias remove <name>\`.`);
        }
        return message.reply({ content: mine.map(([name, command]) => `\`${prefix}${name}\` → \`${prefix}${command}\``).join('\n'), allowedMentions: { parse: [] } });
    },
};
