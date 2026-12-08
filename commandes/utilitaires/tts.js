const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const { AudioPlayerStatus, createAudioResource } = require('@discordjs/voice');
const googleTTS = require('google-tts-api');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');
const {
    getVoiceSession,
    playVoiceResource,
    stopVoiceSession,
    waitForPlayerPlaying
} = require('../../lib/voice');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('tts')
        .setDescription('Lit un message à voix haute dans un salon vocal.')
        .addStringOption(option =>
            option.setName('message')
                .setDescription('Le message à lire (200 caractères maximum).')
                .setRequired(true)
                .setMaxLength(200)
        ),
    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        const { channel } = interaction.member.voice;

        if (!channel) {
            return interaction.reply({
                content: '❌ Vous devez être dans un salon vocal.',
                flags: [MessageFlags.Ephemeral]
            });
        }

        const messageToSpeak = interaction.options.getString('message');
        const guildId = interaction.guild.id;

        await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

        let session;
        let responseAcknowledged = false;
        let playbackFailurePending = false;
        try {
            const audioUrl = googleTTS.getAudioUrl(messageToSpeak, {
                lang: 'fr',
                slow: false,
                host: 'https://translate.google.com',
            });

            session = await getVoiceSession(interaction.client, interaction.guild, channel);
            playVoiceResource(session, createAudioResource(audioUrl), {
                onError: async () => {
                    if (!responseAcknowledged) {
                        playbackFailurePending = true;
                        return;
                    }
                    await interaction.followUp({
                        content: '❌ La lecture audio a échoué.',
                        flags: [MessageFlags.Ephemeral]
                    });
                }
            });

            await waitForPlayerPlaying(session.player);
            if (playbackFailurePending || session.player.state.status !== AudioPlayerStatus.Playing) {
                throw new Error('Audio playback stopped before it could be confirmed.');
            }

            await interaction.editReply({ content: `🗣️ Lecture en cours : "${messageToSpeak}"` });
            responseAcknowledged = true;
            if (playbackFailurePending) {
                await interaction.followUp({
                    content: '❌ La lecture audio a échoué.',
                    flags: [MessageFlags.Ephemeral]
                });
            }
        } catch (error) {
            logSafeError('TTS playback failed:', error);
            if (session && interaction.client.voiceSessions?.get(guildId) === session && !responseAcknowledged) {
                stopVoiceSession(interaction.client, guildId);
            }
            if (!responseAcknowledged) {
                await interaction.editReply({ content: '❌ Erreur lors de la synthèse vocale.' });
            }
        }
    },
};
