const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { AudioPlayerStatus, createAudioResource } = require('@discordjs/voice');
const fs = require('node:fs');
const path = require('node:path');
const { requireGuildInteraction } = require('../../lib/interaction');
const { logSafeError } = require('../../lib/logger');
const {
    getVoiceSession,
    playVoiceResource,
    stopVoiceSession,
    waitForPlayerPlaying
} = require('../../lib/voice');

function loadBobolePlaylist(playlistPath = path.join(__dirname, 'playlist.json')) {
    if (!fs.existsSync(playlistPath)) {
        return [];
    }

    const playlist = JSON.parse(fs.readFileSync(playlistPath, 'utf8'));
    if (!Array.isArray(playlist) || playlist.some(url => {
        if (typeof url !== 'string') {
            return true;
        }
        try {
            return new URL(url).protocol !== 'https:';
        } catch {
            return true;
        }
    })) {
        throw new Error('The Bobole playlist must be an array of HTTPS URLs.');
    }

    return playlist;
}

const radioStations = [
    { label: 'Bobole Radio', description: 'Playlist remplie de boboleries.', value: 'bobole_custom', emoji: '🤖' },
    { label: 'Lofi', description: 'Radio lo-fi pour se détendre et étudier.', value: 'http://usa9.fastcast4u.com/proxy/jamz', emoji: '🎧' },
    { label: 'Europe 2', description: 'Le meilleur de la pop, rock et électro.', value: 'http://europe2.lmn.fm/europe2.mp3', emoji: '🎸' },
    { label: 'Chérie FM', description: 'Les plus belles chansons pop et romantiques.', value: 'https://streaming.nrjaudio.fm/ouuku85n3nje?origine=fluxurlradio', emoji: '💕' },
    { label: 'France Inter', description: 'Radio généraliste, culture et débats.', value: 'http://direct.franceinter.fr/live/franceinter-lofi.mp3', emoji: '📻' },
    { label: 'Franceinfo', description: 'L\'actualité en direct, 24h/24.', value: 'http://direct.franceinfo.fr/live/franceinfo-lofi.mp3', emoji: '📰' },
    { label: 'Fun Radio', description: 'Le son dancefloor.', value: 'http://streaming.radio.funradio.fr/fun-1-44-128', emoji: '🎉' },
    { label: 'Mouv\'', description: 'Rap, hip-hop et nouvelles cultures.', value: 'http://icecast.radiofrance.fr/mouv-hifi.aac', emoji: '🎤' },
    { label: 'NRJ', description: 'Hit Music Only !', value: 'https://streaming.nrjaudio.fm/oumvmk8fnozc?origine=fluxurlradio', emoji: '🔥' },
    { label: 'RTL', description: 'Première radio généraliste de France.', value: 'http://streaming.radio.rtl.fr/rtl-1-44-128', emoji: '📻' },
    { label: 'Skyrock', description: 'Premier sur le rap.', value: 'http://icecast.skyrock.net/s/natio_mp3_128k', emoji: '🚀' }
];

function createSelectMenu() {
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('radio_select')
            .setPlaceholder('Choisissez une radio dans la liste')
            .addOptions(radioStations.map(radio => ({
                label: radio.label,
                description: radio.description,
                value: radio.value,
                emoji: radio.emoji,
            })))
    );
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('radio')
        .setDescription('Lance le lecteur de radio.'),
    loadBobolePlaylist,

    async execute(interaction) {
        if (!await requireGuildInteraction(interaction)) return;

        const guild = interaction.guild;
        const client = interaction.client;
        const voiceChannel = interaction.member.voice.channel;

        if (interaction.isCommand()) {
            const embed = new EmbedBuilder()
                .setTitle('📻 Radio du serveur')
                .setDescription('Sélectionnez une station pour commencer à écouter.')
                .setColor('#3498db')
                .setImage('https://media.discordapp.net/attachments/1258169145145888820/1267862024982630472/standard.gif');

            await interaction.reply({ embeds: [embed], components: [createSelectMenu()], flags: [MessageFlags.Ephemeral] });
            return;
        }

        if (interaction.isStringSelectMenu()) {
            if (!voiceChannel) {
                return interaction.reply({ content: '❌ Vous devez être dans un salon vocal.', flags: [MessageFlags.Ephemeral] });
            }

            const selectedRadioValue = interaction.values[0];
            const selectedRadio = radioStations.find(r => r.value === selectedRadioValue);

            await interaction.deferUpdate();

            let playbackAcknowledged = false;
            let playbackFailurePending = false;
            try {
                const bobolePlaylist = selectedRadioValue === 'bobole_custom' ? loadBobolePlaylist() : [];
                if (selectedRadioValue === 'bobole_custom' && bobolePlaylist.length === 0) {
                    await interaction.followUp({
                        content: '❌ La playlist privée n’est pas configurée ou est vide.',
                        flags: [MessageFlags.Ephemeral]
                    });
                    return;
                }

                const session = await getVoiceSession(client, guild, voiceChannel);
                const onPlaybackError = async () => {
                    if (!playbackAcknowledged) {
                        playbackFailurePending = true;
                        return;
                    }
                    await interaction.followUp({
                        content: '❌ La lecture radio a échoué.',
                        flags: [MessageFlags.Ephemeral]
                    });
                };

                const playNext = () => {
                    let urlToPlay = selectedRadioValue;
                    if (selectedRadioValue === 'bobole_custom') {
                        urlToPlay = bobolePlaylist[Math.floor(Math.random() * bobolePlaylist.length)];
                    }
                    playVoiceResource(session, createAudioResource(urlToPlay), {
                        onIdle: selectedRadioValue === 'bobole_custom' ? () => {
                            if (client.voiceSessions.get(guild.id) === session) {
                                playNext();
                            }
                        } : null,
                        onError: onPlaybackError
                    });
                };

                playNext();
                await waitForPlayerPlaying(session.player);
                if (playbackFailurePending || session.player.state.status !== AudioPlayerStatus.Playing) {
                    throw new Error('Radio playback stopped before it could be confirmed.');
                }

                const embed = new EmbedBuilder()
                    .setTitle(`${selectedRadio.emoji} En cours : ${selectedRadio.label}`)
                    .setDescription(`*${selectedRadio.description}*\n\nLecture en cours.`)
                    .setColor('#2ecc71');

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('radio_stop').setLabel('Arrêter').setStyle(ButtonStyle.Danger),
                    new ButtonBuilder().setCustomId('radio_change').setLabel('Changer de radio').setStyle(ButtonStyle.Primary)
                );

                await interaction.followUp({ embeds: [embed], components: [row], flags: [MessageFlags.Ephemeral] });
                playbackAcknowledged = true;
                if (playbackFailurePending) {
                    await onPlaybackError();
                }
            } catch (error) {
                logSafeError('Radio playback failed:', error);
                if (!playbackAcknowledged) {
                    if (client.voiceSessions.has(guild.id)) {
                        stopVoiceSession(client, guild.id);
                    }
                    await interaction.followUp({
                        content: playbackFailurePending ? '❌ La lecture radio a échoué.' : '❌ Erreur de connexion.',
                        flags: [MessageFlags.Ephemeral]
                    });
                }
            }
        }

        if (interaction.isButton()) {
            await interaction.deferUpdate();
            if (interaction.customId === 'radio_stop') {
                stopVoiceSession(client, guild.id);
                await interaction.followUp({ content: '⏹️ Radio arrêtée.', flags: [MessageFlags.Ephemeral] });
            } else if (interaction.customId === 'radio_change') {
                const embed = new EmbedBuilder().setTitle('📻 Choisissez votre nouvelle radio').setColor('#3498db');
                await interaction.editReply({ embeds: [embed], components: [createSelectMenu()] });
            }
        }
    }
};
