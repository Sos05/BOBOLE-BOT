const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder, MessageFlags } = require('discord.js');
const { downloadBuffer } = require('../../lib/http');
const { logSafeError } = require('../../lib/logger');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('image')
        .setDescription('Génère une image à partir d\'une description.')
        .addStringOption(option =>
            option.setName('description')
                .setDescription('Description de l’image à générer.')
                .setRequired(true)
                .setMaxLength(500)),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        await interaction.editReply({ content: '⏳ Génération de l’image en cours...' });

        const prompt = interaction.options.getString('description');
        if (prompt.length > 500) {
            await interaction.editReply({ content: '❌ La description ne peut pas dépasser 500 caractères.' });
            return;
        }
        const encodedPrompt = encodeURIComponent(prompt);
        const imageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?nologo=true`;

        try {
            const { buffer, contentType } = await downloadBuffer(imageUrl, {
                maxBytes: 8 * 1024 * 1024,
                timeoutMs: 120000,
                allowedHosts: ['image.pollinations.ai'],
                allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
                retries: 1
            });
            const extension = contentType === 'image/jpeg' ? 'jpg' : contentType === 'image/webp' ? 'webp' : 'png';
            const attachmentName = `image_generee.${extension}`;
            const attachment = new AttachmentBuilder(buffer, { name: attachmentName });

            const embed = new EmbedBuilder()
                .setColor('#4285F4')
                .setAuthor({ name: `À la demande de ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() })
                .setTitle(`✨ Image générée : ${prompt.substring(0, 100)}`)
                .setImage(`attachment://${attachmentName}`)
                .setFooter({ text: 'Image générée avec Pollinations.ai' })
                .setTimestamp();

            await interaction.editReply({ content: '', embeds: [embed], files: [attachment] });
        } catch (error) {
            logSafeError('Image generation failed:', error);
            const status = error?.response?.status;
            const rateLimited = status === 402 || status === 429;
            const serviceUnavailable = [502, 503, 504].includes(status);
            let message = '❌ Une erreur est survenue lors de la génération de l’image.';
            if (rateLimited) {
                message = '❌ Le service d’images est temporairement limité. Réessayez dans environ 45 secondes.';
            } else if (serviceUnavailable) {
                message = '❌ Le service d’images ne répond pas pour le moment. Réessayez dans quelques instants.';
            }
            await interaction.editReply({ content: message });
        }
    }
};
