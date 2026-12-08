const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { randomUUID } = require('node:crypto');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');

function getTimerKey(guildId, userId) {
    return `${guildId}:${userId}`;
}

function parseDuration(durationString) {
    const timeRegex = /^(\d+)([smhd])$/;
    const match = durationString.toLowerCase().match(timeRegex);
    if (!match) return null;
    const value = parseInt(match[1]);
    const unit = match[2];
    switch (unit) {
        case 's': return value * 1000;
        case 'm': return value * 1000 * 60;
        case 'h': return value * 1000 * 60 * 60;
        case 'd': return value * 24 * 60 * 60 * 1000;
        default: return null;
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('selfdeco')
        .setDescription('Vous déconnecte du salon vocal après une durée définie.')
        .addStringOption(option =>
            option.setName('duree')
                .setDescription('Durée avant déconnexion (ex. : 10s, 5m, 2h ou 1d ; maximum ~24 jours et 20 heures).')
                .setRequired(true)),

    async execute(interaction) {
        if (interaction.isButton()) {
            if (interaction.customId.startsWith('selfdeco_cancel:')) {
                if (!await requireGuildInteraction(interaction)) return;
                const timerKey = getTimerKey(interaction.guildId, interaction.user.id);
                const timerEntry = interaction.client.timeouts.get(timerKey);
                const token = interaction.customId.split(':')[2];
                if (timerEntry && timerEntry.token === token) {
                    clearTimeout(timerEntry.timer);
                    interaction.client.timeouts.delete(timerKey);

                    const embed = new EmbedBuilder()
                        .setColor('#e74c3c')
                        .setTitle('⏱️ Déconnexion annulée')
                        .setDescription('La déconnexion programmée a bien été annulée.');

                    await interaction.update({ embeds: [embed], components: [] });
                } else {
                    await interaction.update({ content: 'Le délai a déjà expiré ou a été annulé.', components: [] });
                }
            }
            return;
        }

        if (!await requireGuildInteraction(interaction)) return;

        const { member, guild, user, client } = interaction;
        const durationString = interaction.options.getString('duree');

        const voiceChannel = member.voice.channel;
        if (!voiceChannel) {
            return interaction.reply({ content: '❌ Vous devez être dans un salon vocal.', flags: MessageFlags.Ephemeral });
        }

        const durationMs = parseDuration(durationString);
        if (!durationMs) {
            return interaction.reply({ content: '❌ Format de durée invalide (p. ex. : `30m`).', flags: MessageFlags.Ephemeral });
        }
        if (durationMs > 2147483647) {
            return interaction.reply({ content: '❌ La durée est trop longue !', flags: MessageFlags.Ephemeral });
        }

        const timerKey = getTimerKey(guild.id, user.id);
        const existingTimer = client.timeouts.get(timerKey);
        if (existingTimer) {
            clearTimeout(existingTimer.timer);
        }

        const timerToken = randomUUID();
        const timer = setTimeout(async () => {
            try {
                const currentMember = await guild.members.fetch(user.id, { force: true });
                if (currentMember.voice.channelId === voiceChannel.id) {
                    await currentMember.voice.setChannel(null, 'Déconnexion programmée.');
                    await user.send(`👋 Vous avez été déconnecté(e) du salon **${voiceChannel.name}** comme demandé.`)
                        .catch(error => logSafeError('Unable to notify user about scheduled disconnect:', error));
                }
            } catch (error) {
                logSafeError('Scheduled voice disconnect failed:', error);
            } finally {
                if (client.timeouts.get(timerKey)?.timer === timer) {
                    client.timeouts.delete(timerKey);
                }
            }
        }, durationMs);

        client.timeouts.set(timerKey, { timer, token: timerToken });

        const disconnectTime = Math.floor((Date.now() + durationMs) / 1000);
        const embed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle('⏱️ Déconnexion programmée')
            .setDescription(`Je vous déconnecterai du salon **${voiceChannel.name}** dans **${durationString}** (<t:${disconnectTime}:R>).`);

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`selfdeco_cancel:${guild.id}:${timerToken}`)
                .setLabel('Annuler')
                .setStyle(ButtonStyle.Danger)
        );

        await interaction.reply({ embeds: [embed], components: [row], flags: MessageFlags.Ephemeral });
    },
};