const path = require('path');
const { EmbedBuilder, MessageFlags, SlashCommandBuilder } = require('discord.js');
const { updateJson } = require('../../jsonStore');
const { DATA_DIR } = require('../../paths');
const { fail } = require('../../ui');

const FILE = path.join(DATA_DIR, 'juul.json');
const CAPACITY = 50;
const COLOR = 0x2b2d31;

const batteryIcon = (battery) => (battery > CAPACITY / 5 ? '🔋' : '🪫');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('juul')
        .setDescription('Hit your juul')
        .setIntegrationTypes(0, 1)
        .setContexts(0, 1, 2)
        .addSubcommand((sub) => sub.setName('hit').setDescription('Take a puff'))
        .addSubcommand((sub) => sub.setName('charge').setDescription('Charge your juul back to full')),

    async execute(interaction) {
        const userId = interaction.user.id;
        const charging = interaction.options.getSubcommand() === 'charge';
        let entry;
        let dead = false;

        await updateJson(FILE, {}, (all) => {
            const current = all[userId] ?? { puffs: 0, battery: CAPACITY };
            if (charging) {
                current.battery = CAPACITY;
            } else if (current.battery <= 0) {
                dead = true;
            } else {
                current.puffs += 1;
                current.battery -= 1;
            }
            all[userId] = current;
            entry = current;
        });

        if (dead) {
            return interaction.reply({ content: fail('🪫 Your juul is dead. Charge it with `/juul charge`.'), flags: MessageFlags.Ephemeral });
        }

        const lines = charging
            ? ['🔌 Juul charged.', `Battery: ${entry.battery}/${CAPACITY} 🔋`]
            : [`💨 **${entry.puffs}** puff${entry.puffs === 1 ? '' : 's'} total.`, `Battery: ${entry.battery}/${CAPACITY} ${batteryIcon(entry.battery)}`];

        return interaction.reply({ embeds: [new EmbedBuilder().setColor(COLOR).setDescription(lines.join('\n'))] });
    },
};
