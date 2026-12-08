const { randomUUID } = require('node:crypto');
const { SlashCommandBuilder } = require('@discordjs/builders');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    EmbedBuilder,
    PermissionsBitField,
    MessageFlags
} = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { sendToMembers } = require('../../lib/bulk-dm');
const { logSafeError } = require('../../lib/logger');

const PREVIEW_TIMEOUT_MS = 60_000;
const pendingConfirmations = new Map();

async function handleConfirmation(interaction) {
    const match = interaction.customId.match(/^mpall_(confirm|cancel):([0-9a-f-]+)$/);
    if (!match) {
        await interaction.reply({
            content: 'Cette confirmation n’est plus valide.',
            flags: MessageFlags.Ephemeral
        });
        return;
    }

    const [, action, confirmationId] = match;
    const pending = pendingConfirmations.get(confirmationId);
    if (!pending) {
        await interaction.reply({
            content: 'Cette confirmation a expiré ou n’est plus valide.',
            flags: MessageFlags.Ephemeral
        });
        return;
    }
    if (interaction.user.id !== pending.userId) {
        await interaction.reply({
            content: 'Seul l’administrateur ayant lancé cette commande peut répondre.',
            flags: MessageFlags.Ephemeral
        });
        return;
    }

    pendingConfirmations.delete(confirmationId);
    clearTimeout(pending.timeout);

    if (action === 'cancel') {
        await interaction.update({
            content: '❌ Envoi annulé. Aucun message privé n’a été envoyé.',
            embeds: [],
            components: []
        });
        return;
    }

    await interaction.update({
        content: '⏳ Envoi des messages privés en cours...',
        embeds: [],
        components: []
    });

    const result = await sendToMembers(pending.members, pending.messageContent);
    const failures = result.failed === 1 ? '1 échec' : `${result.failed} échecs`;
    const summary = result.failed
        ? `⚠️ DM envoyés : ${result.sent}/${result.attempted} (${failures}).`
        : `✅ DM envoyés : ${result.sent}/${result.attempted}.`;
    await interaction.editReply({ content: summary });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mpall')
        .setDescription('Envoie un message privé à tous les membres du serveur.')
        .addStringOption(option =>
            option.setName('message')
                .setDescription('Le message à envoyer.')
                .setRequired(true)
                .setMaxLength(2000)),
    async execute(interaction) {
        if (interaction.isButton?.()) {
            await handleConfirmation(interaction);
            return;
        }

        if (!await requireGuildInteraction(interaction)) return;
        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
            await interaction.reply({ content: '❌ Vous devez être administrateur pour utiliser cette commande.', flags: MessageFlags.Ephemeral });
            return;
        }

        const messageContent = interaction.options.getString('message');
        if (messageContent.length > 2000) {
            await interaction.reply({ content: '❌ Le message ne peut pas dépasser 2 000 caractères.', flags: MessageFlags.Ephemeral });
            return;
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let allMembers;
        try {
            allMembers = await interaction.guild.members.fetch();
        } catch (error) {
            logSafeError('Bulk DM failed:', error);
            await interaction.editReply({
                content: '❌ Impossible de charger tous les membres. Activez l’intent privilégié « Server Members » dans le portail Discord.'
            });
            return;
        }

        const members = [...allMembers.values()].filter(member => !member.user.bot);
        const confirmationId = randomUUID();
        const preview = new EmbedBuilder()
            .setTitle(`Aperçu de l’envoi — ${members.length} ${members.length === 1 ? 'destinataire' : 'destinataires'}`)
            .setDescription(messageContent);
        const components = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`mpall_confirm:${confirmationId}`)
                .setLabel('Envoyer')
                .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
                .setCustomId(`mpall_cancel:${confirmationId}`)
                .setLabel('Annuler')
                .setStyle(ButtonStyle.Secondary)
        );
        const pending = {
            userId: interaction.user.id,
            members,
            messageContent,
            timeout: null
        };
        pending.timeout = setTimeout(async () => {
            if (pendingConfirmations.get(confirmationId) !== pending) return;
            pendingConfirmations.delete(confirmationId);
            try {
                await interaction.editReply({
                    content: '⏰ Aperçu expiré. Aucun message privé n’a été envoyé.',
                    embeds: [],
                    components: []
                });
            } catch (error) {
                logSafeError('Unable to expire mpall preview:', error);
            }
        }, PREVIEW_TIMEOUT_MS);
        pending.timeout.unref?.();
        pendingConfirmations.set(confirmationId, pending);

        try {
            await interaction.editReply({
                embeds: [preview],
                components: [components],
                allowedMentions: { parse: [] }
            });
        } catch (error) {
            pendingConfirmations.delete(confirmationId);
            clearTimeout(pending.timeout);
            throw error;
        }
    },
};
