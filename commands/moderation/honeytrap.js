const { PermissionsBitField } = require('discord.js');
const { createTrapChannel, readGuildConfig, removeTrapChannelConfig, writeGuildConfig } = require('../../events/trapHelper');
const { currentPrefix } = require('../../prefix');
const { ok, fail } = require('../../ui');

const OLD_NAMES = { setuptrap: 'setup', strap: 'setup', removetrap: 'remove', rmtrap: 'remove', trapstats: 'stats', traps: 'stats' };
const ACTIONS = { setup: 'setup', create: 'setup', remove: 'remove', off: 'remove', stats: 'stats' };

function extractRoleIds(message) {
    const ids = message.content.match(/\b\d{17,20}\b/g) ?? [];
    return [...new Set([...message.mentions.roles.keys(), ...ids.filter((id) => message.guild.roles.cache.has(id))])];
}

async function setup(message, args) {
    const { guild } = message;
    const me = guild.members.me.permissions;
    if (!me.has(PermissionsBitField.Flags.ManageChannels)) return message.reply(fail('I need the `Manage Channels` permission to make the honeypot channel.'));
    if (!me.has(PermissionsBitField.Flags.BanMembers)) return message.reply(fail('I need the `Ban Members` permission before I can turn the honeypot on.'));

    const config = await readGuildConfig(guild.id);
    if (config.trapChannelId && guild.channels.cache.has(config.trapChannelId)) {
        const prefix = currentPrefix();
        return message.reply(fail(`The honeypot is already set up in <#${config.trapChannelId}>. Use \`${prefix}honeytrap stats\` to check on it or \`${prefix}honeytrap remove\` to turn it off.`));
    }

    const roleIds = extractRoleIds(message);
    if (roleIds.length) {
        config.trapExemptRoleIds = [...new Set([...config.trapExemptRoleIds, ...roleIds])];
        await writeGuildConfig(guild.id, config);
    }

    const name = args.filter((arg) => !/^<@&\d+>$/.test(arg) && !guild.roles.cache.has(arg)).join(' ');
    const channel = await createTrapChannel(message, name);
    const exempt = config.trapExemptRoleIds.map((id) => `<@&${id}>`).join(', ') || 'none';
    return message.reply({
        content: `${ok(`Honeypot created: ${channel}`)}\nExempt roles: ${exempt}\n\nAnyone else who posts there gets banned, except bots and people with \`Manage Server\`.`,
        allowedMentions: { parse: [], repliedUser: true },
    });
}

async function remove(message, args) {
    const oldChannelId = await removeTrapChannelConfig(message.guild.id);
    if (!oldChannelId) return message.reply(fail('There\'s no honeypot set up in this server.'));

    if (!['delete', 'del', 'removechannel', 'channel'].includes(args[0]?.toLowerCase())) {
        return message.reply(`${ok(`The honeypot is off. Its channel was <#${oldChannelId}>.`)}\nYou can delete that channel yourself now. Next time, \`${currentPrefix()}honeytrap remove delete\` does both.`);
    }

    const channel = message.guild.channels.cache.get(oldChannelId);
    if (!channel) return message.reply(ok('The honeypot is off. Its channel was already gone.'));
    if (!message.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
        return message.reply(`The honeypot is off, but I couldn't delete <#${oldChannelId}> because I don't have \`Manage Channels\`.`);
    }
    await channel.delete(`Honeypot removed by ${message.author.tag}`);
    return message.reply(ok('The honeypot is off and its channel was deleted.'));
}

async function stats(message) {
    const config = await readGuildConfig(message.guild.id);
    return message.reply(`Honeypot: ${config.trapChannelId ? `<#${config.trapChannelId}>` : `not set up, use \`${currentPrefix()}honeytrap setup\``}\nBanned so far: ${config.trapBanCount}`);
}

module.exports = {
    name: 'honeytrap',
    aliases: ['trap', ...Object.keys(OLD_NAMES)],
    description: 'Sets up, removes or checks a honeypot channel that bans compromised accounts when they post in it.',
    async execute(message, args) {
        if (!message.guild) return message.reply(fail('The honeypot only works in servers.'));
        const used = message.content.slice((message.prefix ?? '').length).trim().split(/\s+/)[0].toLowerCase();
        let action = OLD_NAMES[used];
        if (!action) {
            const given = args.shift()?.toLowerCase();
            action = given ? ACTIONS[given] : 'stats';
            if (!action) {
                const prefix = currentPrefix();
                return message.reply(fail(`Use \`${prefix}honeytrap setup [name] [@exempt roles]\`, \`${prefix}honeytrap remove [delete]\` or \`${prefix}honeytrap stats\`.`));
            }
        }
        if (action === 'stats') return stats(message);
        if (!message.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) return message.reply(fail('You need the `Manage Server` permission to use this.'));
        return action === 'setup' ? setup(message, args) : remove(message, args);
    },
};
