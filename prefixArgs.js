function findRole(message, input) {
    if (!input) return null;
    const roles = message.guild.roles.cache;
    return message.mentions.roles.first()
        || roles.get(String(input).replace(/[<@&>]/g, ''))
        || roles.find((r) => r.name.toLowerCase() === String(input).toLowerCase())
        || null;
}

async function findMember(message, input) {
    if (!input) return null;
    return message.mentions.members.first()
        || message.guild.members.cache.get(input)
        || await message.guild.members.fetch(input).catch(() => null);
}

module.exports = { findRole, findMember };
