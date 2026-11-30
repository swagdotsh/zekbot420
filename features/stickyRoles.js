const { EmbedBuilder } = require('discord.js');
const db = require('../stickyrolesDbHndlr');
const { roleAssignBlocker } = require('../hierarchy');

const SMIRK = '<:smirk2:1498272372539785286>';

const embedReply = (color, title, description) => ({ embeds: [new EmbedBuilder().setColor(color).setTitle(title).setDescription(description)] });

async function guarded(task, failure) {
    try {
        return await task();
    } catch (err) {
        console.error(err);
        return { error: failure };
    }
}

async function statusReply(guildId) {
    const enabled = await db.getStickyRolesEnabled(guildId);
    const roles = (await db.getStickyRoles(guildId)).map((r) => `<@&${r.role_id}>`).join(', ') || 'None set';
    return {
        embeds: [new EmbedBuilder()
            .setColor('#5865f2')
            .setTitle('🎯 Sticky Roles Configuration')
            .addFields(
                { name: 'Status', value: enabled ? '✅ Enabled' : '❌ Disabled', inline: true },
                { name: 'Sticky Roles', value: roles, inline: false }
            )],
    };
}

function setEnabled(guildId, enabling) {
    return guarded(async () => {
        await db.setStickyRolesEnabled(guildId, enabling);
        return enabling
            ? embedReply('#00ff88', '✅ Sticky Roles Enabled', 'Users who rejoin will now get their sticky roles back (unless banned).')
            : embedReply('#ff0000', '❌ Sticky Roles Disabled', 'Sticky roles are now disabled.');
    }, 'Something went wrong updating sticky roles. Try again in a moment.');
}

function addRole(member, role, enableHint) {
    const blocker = roleAssignBlocker(member, role);
    if (blocker) return { error: `${blocker} ${SMIRK}` };
    return guarded(async () => {
        await db.addStickyRole(member.guild.id, role.id);
        return embedReply('#00ff88', '✅ Sticky Role Added', `${role} is now a sticky role.\n\n**Note:** Sticky roles must be enabled using ${enableHint} to take effect.`);
    }, 'Something went wrong adding the sticky role. Try again in a moment.');
}

function removeRole(guildId, role) {
    return guarded(async () => {
        const sticky = await db.getStickyRoles(guildId);
        if (!sticky.some((r) => r.role_id === role.id)) return { error: `${role} is not a sticky role.` };
        await db.removeStickyRole(guildId, role.id);
        return embedReply('#ff0000', '✅ Sticky Role Removed', `${role} is no longer a sticky role.`);
    }, 'Something went wrong removing the sticky role. Try again in a moment.');
}

function setUserRole(member, user, role, adding) {
    if (adding) {
        const blocker = roleAssignBlocker(member, role);
        if (blocker) return { error: `${blocker} ${SMIRK}` };
    }
    return guarded(async () => {
        if (adding) {
            await db.addUserStickyRole(member.guild.id, user.id, role.id);
            return embedReply('#00ff88', '✅ Sticky Role Added to User', `${user} will now keep ${role} if they rejoin.`);
        }
        await db.removeUserStickyRole(member.guild.id, user.id, role.id);
        return embedReply('#ff0000', '✅ Sticky Role Removed from User', `${user} will no longer keep ${role} if they rejoin.`);
    }, 'Something went wrong updating sticky roles. Try again in a moment.');
}

module.exports = { statusReply, setEnabled, addRole, removeRole, setUserRole };
