const { SlashCommandBuilder } = require('@discordjs/builders');
const { PermissionsBitField, MessageFlags } = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { sendToMembers } = require('../../lib/bulk-dm');
const { logSafeError } = require('../../lib/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mpall')
        .setDescription('Envoyer un message privé à tous les membres du serveur')
        .addStringOption(option =>
            option.setName('message')
                .setDescription('Le message à envoyer')
                .setRequired(true)
                .setMaxLength(2000)),
    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;
        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
            await interaction.reply({ content: 'Vous devez être administrateur pour utiliser cette commande.', flags: MessageFlags.Ephemeral });
            return;
        }

        const messageContent = interaction.options.getString('message');
        if (messageContent.length > 2000) {
            await interaction.reply({ content: 'Le message ne peut pas dépasser 2 000 caractères.', flags: MessageFlags.Ephemeral });
            return;
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let allMembers;
        try {
            allMembers = await interaction.guild.members.fetch();
        } catch (error) {
            logSafeError('Bulk DM failed:', error);
            await interaction.editReply({
                content: '❌ Impossible de charger tous les membres. Active l’intent privilégié « Server Members » dans le portail Discord.'
            });
            return;
        }

        const members = [...allMembers.values()].filter(member => !member.user.bot);
        const result = await sendToMembers(members, messageContent);
        const failures = result.failed === 1 ? '1 échec' : `${result.failed} échecs`;
        const summary = result.failed
            ? `⚠️ DM envoyés : ${result.sent}/${result.attempted} (${failures}).`
            : `✅ DM envoyés : ${result.sent}/${result.attempted}.`;
        await interaction.editReply({ content: summary });
    },
};
