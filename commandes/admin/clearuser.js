const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionsBitField, MessageFlags } = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clearuser')
        .setDescription('Supprime les messages de l’utilisateur parmi les 100 derniers ; ceux de plus de 14 jours restent.')
        .addUserOption(option =>
            option.setName('utilisateur')
                .setDescription('L’utilisateur dont vous voulez supprimer les messages.')
                .setRequired(true))
        .addIntegerOption(option =>
            option.setName('nombre')
                .setDescription('Nombre de messages à supprimer (de 1 à 100).')
                .setRequired(true)),

    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages)) {
            return interaction.reply({
                content: '❌ Vous n’avez pas la permission de gérer les messages.',
                flags: MessageFlags.Ephemeral
            });
        }

        const user = interaction.options.getUser('utilisateur');
        const amount = interaction.options.getInteger('nombre');

        if (amount < 1 || amount > 100) {
            return interaction.reply({
                content: '❌ Le nombre doit être entre 1 et 100.',
                flags: MessageFlags.Ephemeral
            });
        }

        const channel = interaction.channel;

        try {
            const messages = await channel.messages.fetch({ limit: 100 });

            const userMessages = messages
                .filter(msg => msg.author.id === user.id)
                .first(amount);

            if (userMessages.length === 0) {
                return interaction.reply({
                    content: `❌ Aucun message récent de ${user.tag} trouvé dans ce salon.`,
                    flags: MessageFlags.Ephemeral
                });
            }

            await channel.bulkDelete(userMessages, true);

            return interaction.reply({
                content: `✅ ${userMessages.length} messages de ${user.tag} ont été supprimés.`,
                flags: MessageFlags.Ephemeral
            });

        } catch (error) {
            logSafeError('Unable to clear member messages:', error);
            return interaction.reply({
                content: '⚠️ Une erreur est survenue lors de la suppression des messages.',
                flags: MessageFlags.Ephemeral
            });
        }
    },
};
