const { EmbedBuilder, InteractionContextType, MessageFlags, SlashCommandBuilder } = require('discord.js');
const counting = require('../../counting');
const { fail } = require('../../ui');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('counting')
        .setDescription('See the next number, the server record and the counting rules')
        .setContexts(InteractionContextType.Guild)
        .setIntegrationTypes(0),

    async execute(interaction) {
        const config = await counting.store.get(interaction.guild.id);
        if (!config.channelId) {
            return interaction.reply({ content: fail('Counting isn\'t on in this server. A moderator can turn it on with `/setup counting`.'), flags: MessageFlags.Ephemeral });
        }
        const embed = new EmbedBuilder()
            .setColor(0x57f287)
            .setTitle('🔢 Counting')
            .setDescription(`Count up from 1 in <#${config.channelId}>, one number per message. A wrong number${config.allowRepeats ? '' : ' or counting twice in a row'} starts it over.`)
            .addFields(
                { name: 'Next number', value: counting.format(config.count + 1), inline: true },
                { name: 'Server record', value: counting.format(config.record), inline: true },
                { name: 'Last counted by', value: config.lastUserId ? `<@${config.lastUserId}>` : 'Nobody yet', inline: true },
            );
        return interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
    },
};
