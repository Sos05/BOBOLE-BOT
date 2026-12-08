const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionsBitField, EmbedBuilder } = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unmute')
        .setDescription('Retire le timeout d’un membre.')
        .addUserOption(option =>
            option.setName('membre')
                .setDescription('Le membre dont vous voulez retirer le timeout.')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('raison')
                .setDescription('La raison du retrait du timeout.')
                .setRequired(false)
        ),

    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
            await interaction.reply({ content: '❌ Vous n’avez pas la permission de retirer le timeout des membres.', flags: 64 });
            return;
        }

        const user = interaction.options.getUser('membre');
        const reason = interaction.options.getString('raison') || 'Aucune raison fournie';

        let member;
        try {
            member = await interaction.guild.members.fetch(user.id, { force: true });
        } catch (error) {
            if (Number(error.code) === 10007) {
                await interaction.reply({ content: '❌ Utilisateur introuvable.', flags: 64 });
            } else {
                logSafeError('Unable to fetch member for untimeout:', error);
                await interaction.reply({ content: '❌ Impossible de vérifier ce membre.', flags: 64 });
            }
            return;
        }

        if (!member.isCommunicationDisabled()) {
            await interaction.reply({ content: '❌ Ce membre n’a pas de timeout actif.', flags: 64 });
            return;
        }

        try {
            await member.timeout(null, reason);

            const unmuteEmbed = new EmbedBuilder()
                .setColor('#32CD32')
                .setTitle('🔊 Timeout retiré')
                .setDescription(`Le timeout de **${user.tag}** a été retiré.`)
                .addFields(
                    { name: 'Raison', value: reason, inline: true },
                    { name: 'Retiré par', value: interaction.user.tag, inline: true }
                )
                .setTimestamp()
                .setFooter({ text: 'Timeout retiré avec succès', iconURL: interaction.client.user.displayAvatarURL() });

            await interaction.reply({ embeds: [unmuteEmbed] });
        } catch (error) {
            logSafeError('Unable to remove member timeout:', error);
            await interaction.reply({ content: '❌ Erreur lors du retrait du timeout de l’utilisateur.', flags: 64 });
        }
    },
};
