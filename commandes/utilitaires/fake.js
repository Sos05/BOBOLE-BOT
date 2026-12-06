const { SlashCommandBuilder } = require('@discordjs/builders');
const { AttachmentBuilder, MessageFlags } = require('discord.js');
const { requireGuildInteraction } = require('../../lib/interaction');
const { downloadBuffer } = require('../../lib/http');
const { logSafeError } = require('../../lib/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('fake')
        .setDescription('Prendre l\'apparence de quelqu\'un pour envoyer un message.')
        .addUserOption(option =>
            option.setName('utilisateur')
                .setDescription('L\'utilisateur dont il faut prendre l\'apparence.')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('message')
                .setDescription('Le message à envoyer.')
                .setRequired(false)
                .setMaxLength(2000))
        .addAttachmentOption(option =>
            option.setName('image')
                .setDescription('L\'image à joindre au message.')
                .setRequired(false)),

    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        const member = interaction.options.getMember('utilisateur');
        const message = interaction.options.getString('message');
        const image = interaction.options.getAttachment('image');

        if (!message && !image) {
            return interaction.reply({
                content: '❌ Vous devez fournir au moins un message ou une image.',
                flags: [MessageFlags.Ephemeral]
            });
        }

        if (!member) {
            return interaction.reply({
                content: '❌ Impossible de trouver cet utilisateur sur le serveur.',
                flags: [MessageFlags.Ephemeral]
            });
        }

        if (image && image.size > 8 * 1024 * 1024) {
            return interaction.reply({
                content: '❌ L’image ne peut pas dépasser 8 Mio.',
                flags: [MessageFlags.Ephemeral]
            });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let webhook;
        let cleanupFailed = false;
        let sendFailed = false;
        try {
            webhook = await interaction.channel.createWebhook({
                name: member.displayName,
                avatar: member.user.displayAvatarURL({ dynamic: true }),
            });

            const payload = {};
            if (message) payload.content = message;
            if (image) {
                const { buffer, contentType } = await downloadBuffer(image.url, {
                    maxBytes: 8 * 1024 * 1024,
                    timeoutMs: 15000,
                    allowedHosts: ['cdn.discordapp.com', 'media.discordapp.net'],
                    allowedContentTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
                });
                const extension = {
                    'image/jpeg': 'jpg',
                    'image/png': 'png',
                    'image/gif': 'gif',
                    'image/webp': 'webp'
                }[contentType];
                payload.files = [new AttachmentBuilder(buffer, { name: `image.${extension}` })];
            }

            await webhook.send(payload);
        } catch (error) {
            logSafeError('Webhook message failed:', error);
            sendFailed = true;
        } finally {
            if (webhook) {
                try {
                    await webhook.delete();
                } catch (error) {
                    cleanupFailed = true;
                    logSafeError('Temporary webhook cleanup failed:', error);
                }
            }
        }

        if (sendFailed) {
            await interaction.editReply({
                content: cleanupFailed
                    ? '❌ L’envoi a échoué et le webhook temporaire n’a pas pu être supprimé. Vérifiez ses permissions dans ce salon.'
                    : '❌ Une erreur est survenue. Vérifiez que le bot peut gérer les webhooks dans ce salon.'
            });
            return;
        }

        await interaction.editReply({
            content: cleanupFailed
                ? '✅ Message envoyé, mais le webhook temporaire n’a pas pu être supprimé.'
                : '✅ Message envoyé avec succès !'
        });
    },
};