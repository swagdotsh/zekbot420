const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const family = require('../../family');
const { fail } = require('../../ui');

const userOption = (description, required = true) => (opt) => opt.setName('user').setDescription(description).setRequired(required);

module.exports = {
    data: new SlashCommandBuilder()
        .setName('family')
        .setDescription('Marry, adopt and build a family tree')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addSubcommand((sub) => sub.setName('marry').setDescription('Ask someone to marry you').addUserOption(userOption('Who to propose to')))
        .addSubcommand((sub) => sub.setName('divorce').setDescription('End your marriage'))
        .addSubcommand((sub) => sub.setName('adopt').setDescription('Ask to adopt someone').addUserOption(userOption('Who to adopt')))
        .addSubcommand((sub) => sub.setName('disown').setDescription('Remove one of your children').addUserOption(userOption('Which child')))
        .addSubcommand((sub) => sub.setName('runaway').setDescription('Leave your parent'))
        .addSubcommand((sub) => sub.setName('view').setDescription('See someone\'s partner, parents and children').addUserOption(userOption('Whose family (default: yours)', false)))
        .addSubcommand((sub) => sub.setName('tree').setDescription('See the whole family tree').addUserOption(userOption('Whose tree (default: yours)', false))),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const user = interaction.user;
        const target = interaction.options.getUser('user');
        const io = {
            send: async (payload) => {
                await interaction.reply(payload);
                return interaction.fetchReply();
            },
            edit: (payload) => interaction.editReply(payload),
        };
        const resolve = family.nameResolver(interaction.client, interaction.guild);
        const done = (result) => {
            if (!result) return null;
            if (result.error) return interaction.reply({ content: fail(result.error), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
            return interaction.reply(result);
        };

        if (sub === 'marry') return done(await family.marry(io, user, target));
        if (sub === 'adopt') return done(await family.adopt(io, user, target));
        if (sub === 'divorce') return done(await family.divorce(user));
        if (sub === 'disown') return done(await family.disown(user, target));
        if (sub === 'runaway') return done(await family.runaway(user));
        if (sub === 'tree') return done(await family.tree(target ?? user, resolve));
        return done(await family.profile(target ?? user, resolve));
    },
};
