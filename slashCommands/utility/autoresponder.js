const { ChannelType, EmbedBuilder, InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { store, MAX_RESPONSES, MATCH_TYPES } = require('../../autoresponder');
const { ok, fail } = require('../../ui');

const reply = (interaction, payload) => interaction.reply({ ...(typeof payload === 'string' ? { content: payload } : payload), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
const sameTrigger = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

module.exports = {
    data: new SlashCommandBuilder()
        .setName('autoresponder')
        .setDescription('Reply automatically when someone says something')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand((sub) => sub.setName('add').setDescription('Add or replace an auto response')
            .addStringOption((opt) => opt.setName('trigger').setDescription('What sets it off (not case sensitive)').setRequired(true).setMaxLength(200))
            .addStringOption((opt) => opt.setName('response').setDescription('What I say. {user} {username} {displayname} {server} {channel} {membercount}').setMaxLength(2000))
            .addStringOption((opt) => opt.setName('match').setDescription('How the message has to match (default: contains)')
                .addChoices(...Object.entries(MATCH_TYPES).map(([value, name]) => ({ name: `Message ${name} the trigger`, value }))))
            .addStringOption((opt) => opt.setName('react').setDescription('Also react with this emoji').setMaxLength(100))
            .addBooleanOption((opt) => opt.setName('reply').setDescription('Reply to the message instead of just sending (default: yes)'))
            .addBooleanOption((opt) => opt.setName('delete').setDescription('Delete the message that set it off (default: no)'))
            .addChannelOption((opt) => opt.setName('channel').setDescription('Only respond in this channel or category').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildCategory)))
        .addSubcommand((sub) => sub.setName('remove').setDescription('Remove an auto response')
            .addStringOption((opt) => opt.setName('trigger').setDescription('The trigger to remove').setRequired(true).setAutocomplete(true)))
        .addSubcommand((sub) => sub.setName('list').setDescription('See every auto response'))
        .addSubcommand((sub) => sub.setName('clear').setDescription('Remove every auto response')),

    async autocomplete(interaction) {
        const config = await store.get(interaction.guild.id);
        const typed = interaction.options.getFocused().toLowerCase();
        return interaction.respond(config.responses
            .filter((r) => r.trigger.toLowerCase().includes(typed))
            .slice(0, 25)
            .map((r) => ({ name: r.trigger.slice(0, 100), value: r.trigger.slice(0, 100) })));
    },

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guildId = interaction.guild.id;

        if (sub === 'add') {
            const trigger = interaction.options.getString('trigger', true).trim();
            const response = interaction.options.getString('response')?.replace(/\\n/g, '\n') ?? null;
            const reactInput = interaction.options.getString('react')?.trim() ?? null;
            if (!response && !reactInput) return reply(interaction, fail('Give me a response, an emoji to react with, or both.'));

            let react = null;
            if (reactInput) {
                const custom = reactInput.match(/<a?:\w+:(\d+)>/);
                react = custom ? custom[1] : reactInput;
                if (custom && !interaction.client.emojis.cache.has(custom[1])) return reply(interaction, fail('I can only react with custom emojis from servers I\'m in.'));
            }

            const channel = interaction.options.getChannel('channel');
            const entry = {
                trigger,
                response,
                match: interaction.options.getString('match') ?? 'contains',
                react,
                reply: interaction.options.getBoolean('reply') ?? true,
                deleteTrigger: interaction.options.getBoolean('delete') ?? false,
                channels: channel ? [channel.id] : [],
                createdBy: interaction.user.id,
            };

            let replaced = false;
            let full = false;
            await store.update(guildId, (data) => {
                const index = data.responses.findIndex((r) => sameTrigger(r.trigger, trigger));
                if (index !== -1) {
                    data.responses[index] = entry;
                    replaced = true;
                } else if (data.responses.length >= MAX_RESPONSES) {
                    full = true;
                } else {
                    data.responses.push(entry);
                }
            });
            if (full) return reply(interaction, fail(`You can have up to ${MAX_RESPONSES} auto responses. Remove one first.`));

            const notes = [];
            if (entry.deleteTrigger && !interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageMessages)) notes.push('I need `Manage Messages` to delete the trigger message.');
            return reply(interaction, ok(`${replaced ? 'Updated' : 'Added'} the auto response for messages that ${MATCH_TYPES[entry.match]} **${trigger}**${channel ? ` in ${channel}` : ''}.`) + (notes.length ? `\n-# ${notes.join(' ')}` : ''));
        }

        if (sub === 'remove') {
            const trigger = interaction.options.getString('trigger', true);
            let removed = false;
            await store.update(guildId, (data) => {
                const before = data.responses.length;
                data.responses = data.responses.filter((r) => !sameTrigger(r.trigger, trigger));
                removed = data.responses.length < before;
            });
            return reply(interaction, removed ? ok(`Removed the auto response for **${trigger}**.`) : fail(`There's no auto response for **${trigger}**.`));
        }

        if (sub === 'clear') {
            const config = await store.get(guildId);
            if (!config.responses.length) return reply(interaction, fail('There aren\'t any auto responses.'));
            await store.update(guildId, (data) => { data.responses = []; });
            return reply(interaction, ok(`Removed all ${config.responses.length} auto responses.`));
        }

        const config = await store.get(guildId);
        if (!config.responses.length) return reply(interaction, 'There aren\'t any auto responses yet. Add one with `/autoresponder add`.');
        const lines = config.responses.map((r, i) => {
            const extras = [r.react ? `reacts ${/^\d+$/.test(r.react) ? `<:e:${r.react}>` : r.react}` : null, r.channels?.length ? `in <#${r.channels[0]}>` : null, r.deleteTrigger ? 'deletes the trigger' : null].filter(Boolean);
            const preview = r.response ? ` → ${r.response.replace(/\n/g, ' ').slice(0, 80)}${r.response.length > 80 ? '…' : ''}` : '';
            return `\`${i + 1}.\` ${MATCH_TYPES[r.match]} **${r.trigger.slice(0, 60)}**${preview}${extras.length ? `\n-# ${extras.join(' · ')}` : ''}`;
        });
        const embed = new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle(`Auto responses (${config.responses.length}/${MAX_RESPONSES})`)
            .setDescription(lines.join('\n').slice(0, 4096));
        return reply(interaction, { embeds: [embed] });
    },
};
