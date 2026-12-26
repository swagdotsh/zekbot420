const { currentPrefix } = require('../../prefix');
const { readModlogConfig, updateModlogConfig } = require('../../features/modlogConfig');
const { ok, fail } = require('../../ui');

function normalizeName(s) {
  return (s ?? '').toString().replace(/\s+/g, '').toLowerCase();
}

function extractChannelId(input) {
  const raw = (input ?? '').toString().trim();
  if (!raw) return null;

  const mentionMatch = raw.match(/^<#(\d+)>$/);
  if (mentionMatch) return mentionMatch[1];

  const idMatch = raw.match(/^\d+$/);
  if (idMatch) return raw;

  return null;
}

module.exports = {
  name: 'modlog',
  aliases: ['log'],
  async execute(message, args) {
    if (!message.member.permissions.has('Administrator') && message.author.id !== message.guild.ownerId) {
      return message.reply({ content: 'You do not have the required permissions to run this command. <:smirk2:1498272372539785286>' });
    }

    const input = (args[0] ?? '').trim();
    if (!input) {
      return message.reply({
        content:
          'Please provide a channel (#channel, channel ID, or channel name).\n' +
          `Example: \`${currentPrefix()}modlog #mod-logs\`\n` +
          `To disable: \`${currentPrefix()}modlog off\``,
      });
    }

    const guildId = message.guild.id;

    if (['off', 'disable', 'none', 'clear', 'reset'].includes(input.toLowerCase())) {
      await updateModlogConfig(guildId, { channelId: null });
      return message.reply({ content: ok('Modlog has been disabled for this server.') });
    }

    const channelId = extractChannelId(input);
    let channel = null;

    if (channelId) {
      channel = message.guild.channels.cache.get(channelId) ?? null;
    }

    if (!channel) {
      const target = normalizeName(input);
      channel = message.guild.channels.cache.find((ch) => normalizeName(ch.name) === target) ?? null;
    }

    if (!channel) {
      return message.reply({ content: fail('Could not find that channel. Please check the name/ID.') });
    }

    if (!channel.isTextBased?.() || channel.isDMBased?.()) {
      return message.reply({ content: fail('Please choose a server text channel (not a category/voice/DM).') });
    }

    const config = await readModlogConfig(guildId);
    if (config.channelId) {
      return message.reply({
        content:
          `Modlog is already configured in <#${config.channelId}>. Use \`${currentPrefix()}modlog off\` to disable it, then run \`${currentPrefix()}modlog #channel\` to choose another channel. AutoMod alerts can be managed with \`/automod words\`. <:smirk2:1498272372539785286>`,
      });
    }

    await updateModlogConfig(guildId, { channelId: channel.id });

    return message.reply({ content: ok(`Modlog channel has been set to ${channel}.`) });
  },
};
