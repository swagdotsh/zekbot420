const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const { AttachmentBuilder, PermissionFlagsBits } = require('discord.js');
const { fetchLimited } = require('../safeFetch');

const SMIRK = '<:smirk2:1498272372539785286>';
const MAX_EMOJI_SIZE = 256 * 1024;
const MAX_DOWNLOAD_SIZE = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
const PAD = 'pad=128:128:(ow-iw)/2:(oh-ih)/2:color=0x00000000';

const STATIC_FILTER = `scale=128:128:force_original_aspect_ratio=decrease,${PAD}`;
const ANIMATED_FILTER = `fps=15,scale=128:128:force_original_aspect_ratio=decrease:flags=lanczos,${PAD},split[s0][s1];[s0]palettegen=max_colors=128[p];[s1][p]paletteuse=dither=bayer`;

function isHttpUrl(url) {
    try {
        return ['http:', 'https:'].includes(new URL(url).protocol);
    } catch {
        return false;
    }
}

function extensionFor(url, attachment) {
    if (attachment?.name) return path.extname(attachment.name).toLowerCase() || '.img';
    try {
        const ext = path.extname(new URL(url).pathname).toLowerCase();
        return IMAGE_EXTENSIONS.includes(ext) ? ext : '.img';
    } catch {
        return '.img';
    }
}

function runFfmpeg(args) {
    return new Promise((resolve, reject) => {
        const ffmpeg = spawn(ffmpegPath, ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
        let stderr = '';
        ffmpeg.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
        ffmpeg.on('error', reject);
        ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(stderr || `ffmpeg exited with code ${code}`))));
    });
}

function emojiRequestError({ guild, member, name, url }) {
    if (!guild) return 'This command can only be used in a server.';
    if (!member.permissions.has(PermissionFlagsBits.ManageGuildExpressions)) {
        return `You need the **Create Expressions** or **Manage Expressions** permission to use this. ${SMIRK}`;
    }
    if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageGuildExpressions)) {
        return `I need the **Create Expressions** or **Manage Expressions** permission to add emojis. ${SMIRK}`;
    }
    if (!/^\w{2,32}$/.test(name)) {
        return 'Emoji names must be 2-32 characters and can only contain letters, numbers, and underscores.';
    }
    if (!url || !isHttpUrl(url)) return 'Please provide a valid image/gif URL or attach a file.';
    return null;
}

async function createEmoji({ guild, name, url, attachment }) {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'zekbot-emoji-'));
    const inputExt = extensionFor(url, attachment);
    const animated = inputExt === '.gif' || attachment?.contentType === 'image/gif';
    const outputExt = animated ? '.gif' : '.png';
    const inputPath = path.join(tempDir, `input${inputExt}`);
    const outputPath = path.join(tempDir, `emoji${outputExt}`);

    try {
        await fs.writeFile(inputPath, await fetchLimited(url, { maxBytes: MAX_DOWNLOAD_SIZE }));
        await runFfmpeg(animated
            ? ['-i', inputPath, '-vf', ANIMATED_FILTER, '-loop', '0', outputPath]
            : ['-i', inputPath, '-vf', STATIC_FILTER, '-frames:v', '1', '-compression_level', '9', outputPath]);

        const output = await fs.readFile(outputPath);
        if (output.length > MAX_EMOJI_SIZE) {
            return {
                content: `I compressed it, but it is still too large for a Discord emoji.\nFinal size: \`${Math.ceil(output.length / 1024)} KB\`\nDiscord emoji limit: \`256 KB\``,
                files: [new AttachmentBuilder(output, { name: `compressed-too-large${outputExt}` })],
            };
        }

        const emoji = await guild.emojis.create({ attachment: output, name });
        return { content: `Added emoji: ${emoji} \`:${emoji.name}:\`` };
    } catch (error) {
        console.error(error);
        return { content: `Failed to add that emoji. Make sure the file is a valid image/gif and that I have permission to create emojis. ${SMIRK}` };
    } finally {
        await fs.rm(tempDir, { recursive: true, force: true }).catch(() => null);
    }
}

module.exports = { emojiRequestError, createEmoji };
