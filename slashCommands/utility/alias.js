const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const aliases = require('../../aliases');
const { currentPrefix } = require('../../prefix');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });

function isCommand(client) {
    return (name) => client.commands.some((cmd) => cmd.name === name || cmd.aliases?.includes(name));
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('alias')
        .setDescription('Your own shortcuts for prefix commands')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addSubcommand((sub) => sub.setName('add').setDescription('Make a shortcut, like "np" for "fm"')
            .addStringOption((opt) => opt.setName('name').setDescription('What you\'ll type after the prefix').setRequired(true).setMaxLength(32))
            .addStringOption((opt) => opt.setName('command').setDescription('The command it runs, with any arguments, like "ban spam"').setRequired(true).setMaxLength(300)))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Delete a shortcut')
            .addStringOption((opt) => opt.setName('name').setDescription('The shortcut to delete').setRequired(true).setAutocomplete(true)))
        .addSubcommand((sub) => sub.setName('list').setDescription('See your shortcuts')),

    async autocomplete(interaction) {
        const mine = await aliases.listAliases(interaction.user.id);
        const typed = interaction.options.getFocused().toLowerCase();
        return interaction.respond(Object.entries(mine)
            .filter(([name]) => name.includes(typed))
            .slice(0, 25)
            .map(([name, command]) => ({ name: `${name} → ${command}`.slice(0, 100), value: name })));
    },

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const prefix = currentPrefix();

        if (sub === 'add') {
            const checked = aliases.validate(interaction.options.getString('name', true), interaction.options.getString('command', true), isCommand(interaction.client));
            if (checked.error) return reply(interaction, fail(checked.error));
            const result = await aliases.setAlias(interaction.user.id, checked.name, checked.command);
            if (result.error) return reply(interaction, fail(result.error));
            return reply(interaction, ok(`\`${prefix}${checked.name}\` now runs \`${prefix}${checked.command}\`. Anything you type after it gets added on the end.`) +
                '\n-# Aliases are yours and work in every server, with whatever prefix that server uses.');
        }

        if (sub === 'remove') {
            const name = interaction.options.getString('name', true).toLowerCase();
            const removed = await aliases.removeAlias(interaction.user.id, name);
            return reply(interaction, removed ? ok(`Deleted \`${name}\`.`) : fail(`You don't have an alias called \`${name}\`.`));
        }

        const mine = Object.entries(await aliases.listAliases(interaction.user.id));
        if (!mine.length) return reply(interaction, 'You don\'t have any aliases yet. Make one with `/alias add`.');
        return reply(interaction, {
            embeds: [new EmbedBuilder()
                .setColor(0x5865f2)
                .setTitle(`Your aliases (${mine.length}/${aliases.MAX_ALIASES})`)
                .setDescription(mine.map(([name, command]) => `\`${prefix}${name}\` → \`${prefix}${command}\``).join('\n'))],
        });
    },
};
