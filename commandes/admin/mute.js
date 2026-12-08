const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionsBitField, EmbedBuilder } = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');

function parseDuration(input) {
    if (!input) return null;
    const match = input.match(/^(\d+)(s|m|h|d)$/);
    if (!match) return null;

    const value = Number(match[1]);
    if (!Number.isSafeInteger(value)) return null;
    const unit = match[2];

    switch (unit) {
        case 's': return value * 1000;
        case 'm': return value * 60 * 1000;
        case 'h': return value * 60 * 60 * 1000;
        case 'd': return value * 24 * 60 * 60 * 1000;
        default: return null;
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mute')
        .setDescription('Applique un timeout temporaire à un membre.')
        .addUserOption(option =>
            option.setName('membre')
                .setDescription('Le membre auquel appliquer le timeout.')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('temps')
                .setDescription('Durée du timeout : 10s (secondes), 10m (minutes), 2h (heures) ou 3d (jours), max. 28 jours.')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('raison')
                .setDescription('La raison du timeout.')
                .setRequired(false)
        ),

    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
            await interaction.reply({ content: '❌ Vous n’avez pas la permission d’appliquer un timeout aux membres.', flags: 64 });
            return;
        }

        const user = interaction.options.getUser('membre');
        const durationInput = interaction.options.getString('temps');
        const reason = interaction.options.getString('raison') || 'Aucune raison fournie';

        if (!durationInput) {
            await interaction.reply({ content: '❌ Vous devez indiquer une durée pour le timeout.', flags: 64 });
            return;
        }

        const duration = parseDuration(durationInput);
        if (!duration || duration > 28 * 24 * 60 * 60 * 1000) {
            await interaction.reply({ content: '❌ Durée invalide. Utilisez par exemple : 10m, 2h ou 3d.', flags: 64 });
            return;
        }

        let member;
        try {
            member = await interaction.guild.members.fetch(user.id, { force: true });
        } catch (error) {
            if (Number(error.code) === 10007) {
                await interaction.reply({ content: '❌ Utilisateur introuvable.', flags: 64 });
            } else {
                logSafeError('Unable to fetch member for timeout:', error);
                await interaction.reply({ content: '❌ Impossible de vérifier ce membre.', flags: 64 });
            }
            return;
        }

        if (member.isCommunicationDisabled()) {
            await interaction.reply({ content: '❌ Ce membre a déjà un timeout actif.', flags: 64 });
            return;
        }

        try {
            await member.timeout(duration, reason);

            const muteEmbed = new EmbedBuilder()
                .setColor('#FFA500')
                .setTitle('🔇 Timeout appliqué à un membre')
                .setDescription(`Un timeout a été appliqué à **${user.tag}**.`)
                .addFields(
                    { name: 'Raison', value: reason, inline: true },
                    { name: 'Appliqué par', value: interaction.user.tag, inline: true },
                    { name: 'Durée', value: durationInput, inline: true }
                )
                .setTimestamp()
                .setFooter({ text: 'Timeout appliqué avec succès', iconURL: interaction.client.user.displayAvatarURL() });

            await interaction.reply({ embeds: [muteEmbed] });
        } catch (error) {
            logSafeError('Unable to timeout member:', error);
            await interaction.reply({ content: '❌ Erreur lors de l’application du timeout à l’utilisateur.', flags: 64 });
        }
    },
};
