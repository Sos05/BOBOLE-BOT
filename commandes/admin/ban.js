const { SlashCommandBuilder } = require('discord.js');
const { PermissionsBitField, EmbedBuilder, MessageFlags } = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Bannit un utilisateur du serveur.')
        .addUserOption(option =>
            option.setName('utilisateur')
                .setDescription('L’utilisateur à bannir.')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('raison')
                .setDescription('La raison du bannissement.')
                .setRequired(false)),

    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
            await interaction.reply({ content: '❌ Vous n\'avez pas la permission de bannir des membres.', flags: [MessageFlags.Ephemeral] });
            return;
        }

        const user = interaction.options.getUser('utilisateur');
        const raison = interaction.options.getString('raison') || 'Aucune raison fournie.';
        let member;
        try {
            member = await interaction.guild.members.fetch(user.id, { force: true });
        } catch (error) {
            if (Number(error.code) === 10007) {
                await interaction.reply({ content: '❌ Utilisateur introuvable sur le serveur.', flags: [MessageFlags.Ephemeral] });
            } else {
                logSafeError('Unable to fetch member for ban:', error);
                await interaction.reply({ content: '❌ Impossible de vérifier ce membre.', flags: [MessageFlags.Ephemeral] });
            }
            return;
        }

        try {
            await member.ban({ reason: raison });

                const embed = new EmbedBuilder()
                    .setTitle('🚫 Bannissement réussi')
                    .setDescription(`L’utilisateur **${user.tag}** a été banni avec succès. 🛑`)
                    .addFields(
                        { name: '⏳ Date du bannissement', value: new Date().toLocaleString(), inline: true },
                        { name: '⚠️ Raison', value: raison, inline: true }
                    )
                    .setColor('#FF0000')
                    .setThumbnail(user.displayAvatarURL())
                    .setFooter({ text: 'Action effectuée par ' + interaction.user.tag, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            logSafeError('Unable to ban member:', error);
            await interaction.reply({ content: '⚠️ Une erreur est survenue lors du bannissement de cet utilisateur.', flags: [MessageFlags.Ephemeral] });
        }
    },
};