const { PermissionFlagsBits } = require('discord.js');
const { logClearMessages } = require('../../log');
const { clearedText, transcript } = require('../../features/clear');
const { fail } = require('../../ui');

module.exports = {
  name: 'clear',
  cooldown: 3,
  aliases: ['purge'],
  async execute(message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return message.reply('You need the **Manage Messages** permission to clear messages. <:smirk2:1498272372539785286>');
    }

    if (!args[0] || isNaN(args[0])) {
      return message.reply(fail('Please specify the number of messages to clear.'));
    }

    const amount = parseInt(args[0]);

    if (amount <= 0 || amount > 100) {
      return message.reply(fail('You can clear between 1 and 100 messages at a time.'));
    }

    await message.delete().catch(() => {});

    const messages = await message.channel.messages.fetch({ limit: amount });

    const deleted = await message.channel.bulkDelete(messages, true);
    const cleared = messages.filter(msg => deleted.has(msg.id));
    const confirmation = await message.channel.send(clearedText(cleared.size, messages.size));
    setTimeout(() => confirmation.delete().catch(() => {}), 5000);

    if (cleared.size) await logClearMessages(message.client, message, message.author, cleared.size, transcript(cleared));
  }
};
