const { PermissionsBitField } = require('discord.js');
const { getManagedChannel, isVoiceMasterOrStaff, deleteManagedChannel, buildVcInfo } = require('../commands/voicemaster/vmManager');

function withControlledVc(member, action) {
    const voiceChannel = member?.voice?.channel;
    if (!voiceChannel) return { error: 'You need to be in a VoiceMaster VC to use this command.' };
    const managed = getManagedChannel(member.client, voiceChannel.id);
    if (!managed) return { error: 'This is not a VoiceMaster VC.' };
    if (!isVoiceMasterOrStaff(member, managed)) return { error: 'Only the voicemaster or staff with **Manage Channels** can use this command.' };
    return action(voiceChannel, managed);
}

const deleteVc = (member) => withControlledVc(member, (voiceChannel) => ({
    content: 'Deleting this VoiceMaster VC.',
    after: () => deleteManagedChannel(member.client, voiceChannel.id, `VoiceMaster VC deleted by ${member.user.tag}`),
}));

const toggleLock = (member, againHint) => withControlledVc(member, async (voiceChannel) => {
    const everyoneId = member.guild.roles.everyone.id;
    const locked = voiceChannel.permissionOverwrites.cache.get(everyoneId)?.deny?.has(PermissionsBitField.Flags.Connect) ?? false;
    await voiceChannel.permissionOverwrites.edit(everyoneId, { Connect: locked ? null : false });
    return { content: locked ? `VC unlocked.\n-# Tip: To lock, run ${againHint} again.` : `VC locked.\n-# Tip: To unlock, run ${againHint} again.` };
});

const setLimit = (member, limit, removeHint) => withControlledVc(member, async (voiceChannel) => {
    if (!limit) {
        await voiceChannel.setUserLimit(0, `VoiceMaster limit removed by ${member.user.tag}`);
        return { content: 'VC user limit removed.' };
    }
    if (!Number.isInteger(limit) || limit < 2 || limit > 99) {
        return { error: `Please provide a user limit from **2** to **99**.\nUse \`0\` or run ${removeHint} with no input to remove the limit.` };
    }
    await voiceChannel.setUserLimit(limit, `VoiceMaster limit changed by ${member.user.tag}`);
    return { content: `VC user limit set to **${limit}**.` };
});

const rename = (member, input) => withControlledVc(member, async (voiceChannel, managed) => {
    const requested = String(input ?? '').trim();
    const owner = requested ? null : await member.guild.members.fetch(managed.ownerId).catch(() => null);
    const name = requested || `${owner?.displayName || 'User'}'s VC`;
    if (name.length > 100) return { error: 'VC name must be **100 characters or fewer**.' };
    await voiceChannel.setName(name, `VoiceMaster VC renamed by ${member.user.tag}`);
    return { content: requested ? `VC renamed to **${name}**.` : `VC name reset to **${name}**.` };
});

const kick = (member, target, missingTarget) => withControlledVc(member, async (voiceChannel) => {
    if (!target) return { error: missingTarget };
    if (target.id === member.id) return { error: 'You cannot kick yourself from the VC with this command.' };
    if (target.voice?.channelId !== voiceChannel.id) return { error: 'That user is not in your VoiceMaster VC.' };
    await target.voice.disconnect(`Kicked from VoiceMaster VC by ${member.user.tag}`);
    return { content: `Kicked **${target.displayName}** from the VC.` };
});

function vcInfo(member, channel = null) {
    const target = channel ?? member?.voice?.channel;
    if (!target) return { error: 'Join a VoiceMaster VC, or pick one, to see its info.' };
    const managed = getManagedChannel(member.client, target.id);
    if (!managed) return { error: `${target} isn't a VoiceMaster VC.` };
    return { embeds: [buildVcInfo(target, managed)], allowedMentions: { parse: [] } };
}

module.exports = { deleteVc, toggleLock, setLimit, rename, kick, vcInfo };
