const { currentPrefix } = require('../../prefix');
const { XP_LIMITS, getConfig, setConfig } = require('../../leveling');
const { fail } = require('../../ui');

module.exports = {
    name: 'levelsetup',
    aliases: ['levelconfig', 'lvlconfig', 'lvlsetup'],
    async execute(message, args) {
        if (!message.member.permissions.has('ManageGuild')) {
            return message.reply('You need the **Manage Server** permission to run this. <:smirk2:1498272372539785286>');
        }

        const existingConfig = await getConfig(message.guild.id);
        if (existingConfig) {
            return message.reply(
                `Leveling is already configured for <#${existingConfig.level_channel}>. Use \`${currentPrefix()}rank\`, \`${currentPrefix()}leaderboard\`, or \`${currentPrefix()}lvlrole <level> @role\` to manage it. <:smirk2:1498272372539785286>`
            );
        }

        const flags = {};
        for (let i = 0; i < args.length; i++) {
            if (args[i].startsWith('--')) {
                flags[args[i].slice(2)] = args[i + 1];
                i++;
            }
        }

        const channelMention = flags['channel'];
        const xpRange = flags['xp'];
        const lbFlag = flags['lb'];

        if (!channelMention || !xpRange || !lbFlag) {
            return message.reply(
                `Usage: \`${currentPrefix()}levelsetup --channel #channel --xp 10-30 --lb yes/no\`\n` +
                `XP range must be between ${XP_LIMITS.min} and ${XP_LIMITS.max} (e.g. \`10-30\`, \`5-20\`)`
            );
        }

        const channelId = channelMention.replace(/[<#>]/g, '');
        const channel = message.guild.channels.cache.get(channelId);
        if (!channel) return message.reply(fail('Invalid channel.'));

        const [minStr, maxStr] = xpRange.split('-');
        const xpMin = parseInt(minStr);
        const xpMax = parseInt(maxStr);

        if (isNaN(xpMin) || isNaN(xpMax) || xpMin < XP_LIMITS.min || xpMax > XP_LIMITS.max || xpMin >= xpMax) {
            return message.reply(fail(`Invalid XP range. Min must be ≥ ${XP_LIMITS.min}, max must be ≤ ${XP_LIMITS.max}, and min must be less than max.`));
        }

        const lbEnabled = lbFlag.toLowerCase() === 'yes';

        try {
            await setConfig(message.guild.id, {
                levelChannel: channelId,
                xpMin,
                xpMax,
                lbEnabled
            });

            await message.reply({
                embeds: [{
                    color: 0x5865f2,
                    title: '✅ Leveling Setup Complete',
                    fields: [
                        { name: 'Level-up Channel', value: `<#${channelId}>`, inline: true },
                        { name: 'XP Range', value: `${xpMin}–${xpMax} per message`, inline: true },
                        { name: 'Leaderboard', value: lbEnabled ? 'Enabled' : 'Disabled', inline: true }
                    ]
                }]
            });
        } catch (err) {
            console.error(err);
            await message.reply(fail('Something went wrong saving the config.'));
        }
    }
};
