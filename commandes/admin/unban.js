const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionsBitField, MessageFlags } = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('Débannit un utilisateur du serveur.')
        .addStringOption(option =>
            option.setName('utilisateur')
                .setDescription('L’ID Discord de l’utilisateur à débannir.')
                .setRequired(true)
        ),

    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
            await interaction.reply({
                content: '❌ Vous n\'avez pas la permission de débannir des membres.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        const userId = interaction.options.getString('utilisateur');

        try {
            await interaction.guild.members.unban(userId);
            await interaction.reply({
                content: `✅ L’utilisateur portant l’ID **${userId}** a été débanni.`,
                flags: 64
            });
        } catch (error) {
            logSafeError('Unable to unban user:', error);
            await interaction.reply({
                content: '❌ Utilisateur introuvable ou non banni.',
                flags: MessageFlags.Ephemeral
            });
        }
    },
};
