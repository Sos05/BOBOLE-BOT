const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { batchEmbeds, splitText } = require('../../lib/discord-text');
const { downloadBuffer } = require('../../lib/http');
const { logSafeError } = require('../../lib/logger');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview" });

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ia')
        .setDescription('Pose une question à l\'intelligence artificielle Gemini.')
        .addStringOption(option =>
            option.setName('question')
                .setDescription('La question que vous voulez poser.')
                .setRequired(true)
                .setMaxLength(4000))
        .addAttachmentOption(option =>
            option.setName('fichier')
                .setDescription('Image ou document à joindre à votre question.')
                .setRequired(false)),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        await interaction.editReply({ content: '⏳ Gemini réfléchit à votre question...' });

        const question = interaction.options.getString('question');
        const attachment = interaction.options.getAttachment('fichier');

        try {
            let promptParts = [question];

            if (attachment) {
                if (attachment.size > 10 * 1024 * 1024) {
                    throw new Error('The attachment exceeds 10 MiB.');
                }
                const { buffer, contentType } = await downloadBuffer(attachment.url, {
                    maxBytes: 10 * 1024 * 1024,
                    timeoutMs: 15000,
                    allowedHosts: ['cdn.discordapp.com', 'media.discordapp.net'],
                    allowedContentTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
                });
                promptParts.push({
                    inlineData: {
                        data: buffer.toString('base64'),
                        mimeType: contentType || attachment.contentType
                    }
                });
            }

            const result = await model.generateContent(promptParts);
            const text = (result.response.text() || 'Je n’ai pas reçu de réponse exploitable.')
                .replace(/^#### (.*$)/gim, '### $1');
            const chunks = splitText(text, 3900);
            const embeds = chunks.map((chunk, index) => {
                const embed = new EmbedBuilder().setColor('#4285F4').setDescription(chunk);
                if (index === 0) {
                    embed.setAuthor({ name: `Question de ${interaction.user.tag}`, iconURL: interaction.user.displayAvatarURL() });
                    embed.setTitle(question.substring(0, 256));
                }
                if (index === chunks.length - 1) {
                    embed.setFooter({ text: 'Propulsé par Google Gemini' }).setTimestamp();
                }
                return embed;
            });

            for (const [index, batch] of batchEmbeds(embeds).entries()) {
                if (index === 0) {
                    await interaction.editReply({ content: '', embeds: batch });
                } else {
                    await interaction.followUp({ embeds: batch, flags: MessageFlags.Ephemeral });
                }
            }

        } catch (error) {
            logSafeError('AI request failed:', error);
            await interaction.editReply({ content: '❌ Une erreur est survenue.' });
        }
    },
};
