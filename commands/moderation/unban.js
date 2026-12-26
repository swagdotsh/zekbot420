const { PermissionFlagsBits } = require('discord.js');
const { logUnban } = require('../../log');
const { fail } = require('../../ui');

module.exports = {
  name: 'unban',
  aliases: ['deban'],
  async execute(message, args) {
    if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) return message.reply(fail('You need the `Ban Members` permission to use this command.'));

    const identifier = args[0];
    if (!identifier) return message.reply(fail('Provide a user ID or tag to unban.'));

    try {
      const bans = await message.guild.bans.fetch();
      const target = bans.find(ban => 
        ban.user.id === identifier || 
        ban.user.tag.toLowerCase() === identifier.toLowerCase()
      );

      if (!target) return message.reply(fail('User not found in ban list.'));

      await message.guild.members.unban(target.user.id);
      message.reply(`👍`);

      await logUnban(message.client, message.guild, target.user, message.author);
    } catch (err) {
      console.error(err);
      message.reply(fail('Failed to unban the user.'));
    }
  }
};
