const { currentPrefix } = require('../../prefix');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ComponentType,
    PermissionFlagsBits,
} = require('discord.js');
const { deleteConfig, readConfig, updateConfig } = require('../../starboardHandler');
const { ok } = require('../../ui');

module.exports = {
    name: 'starboard',
    aliases: ['sb', 'starboardchannel'],

    async execute(message, args) {
        if (!message.guild || !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            return message.reply('You need the `Manage Server` permission to configure the starboard. <:smirk2:1498272372539785286>');
        }

        if (args[0]?.toLowerCase() === 'off') {
            const confirmId = `starboard-off:${message.guild.id}:${message.author.id}`;
            const confirmationMessage = await message.reply({
                content: 'This will delete this server\'s saved starboard configuration. Already-posted starboard messages will stay. Continue?',
                components: [
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId(confirmId)
                            .setLabel('Confirm')
                            .setStyle(ButtonStyle.Danger)
                    ),
                ],
            });

            try {
                const confirmation = await confirmationMessage.awaitMessageComponent({
                    componentType: ComponentType.Button,
                    time: 30_000,
                    filter: (interaction) =>
                        interaction.customId === confirmId && interaction.user.id === message.author.id,
                });

                await deleteConfig(message.guild.id);
                return confirmation.update({
                    content: ok('Starboard has been turned off and its saved configuration was deleted.'),
                    components: [],
                });
            } catch {
                return confirmationMessage.edit({
                    content: 'Starboard shutdown cancelled.',
                    components: [],
                }).catch(() => null);
            }
        }

        const existingConfig = await readConfig(message.guild.id);
        if (existingConfig.channelId) {
            return message.reply(
                `Starboard is already configured in <#${existingConfig.channelId}>. Use \`${currentPrefix()}starboardthreshold <number>\`, \`${currentPrefix()}starboardself <yes|no>\`, or \`${currentPrefix()}staremoji <emoji>\` to manage it. Use \`${currentPrefix()}starboard off\` to remove it. <:smirk2:1498272372539785286>`
            );
        }

        const channel = message.mentions.channels.find(c => c.guildId === message.guild.id);
        if (!channel || !channel.isTextBased?.() || channel.isDMBased?.()) {
            return message.reply(`Mention a server text channel. Example: \`${currentPrefix()}starboard #starboard\`.\nAfter that, use \`${currentPrefix()}starboardthreshold <number>\` to set the starboard minimum amount before a message gets featured, and \`${currentPrefix()}starboardself <yes|no>\` to allow self-starring.\n-# To disable starboard, run \`${currentPrefix()}starboard off\`. Keep in mind that this **will delete your server's starboard config**.`);
        }

        await updateConfig(message.guild.id, (config) => {
            config.channelId = channel.id;
        });

        return message.reply(ok(`Starboard channel set to ${channel}.`));
    },
};
