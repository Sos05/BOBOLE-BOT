const {
    AudioPlayerStatus,
    VoiceConnectionStatus,
    createAudioPlayer,
    entersState,
    getVoiceConnection,
    joinVoiceChannel
} = require('@discordjs/voice');

function logVoiceError(context, error) {
    console.error(context, error?.name, error?.code);
}

function ensureVoiceMaps(client) {
    client.voiceSessions ??= new Map();
    client.voiceSessionPromises ??= new Map();
    client.voiceDisconnectTimers ??= new Map();
}

function clearVoiceDisconnectTimer(client, guildId) {
    const timer = client.voiceDisconnectTimers?.get(guildId);
    if (timer) {
        clearTimeout(timer);
        client.voiceDisconnectTimers.delete(guildId);
    }
}

async function getVoiceSession(client, guild, channel) {
    ensureVoiceMaps(client);
    clearVoiceDisconnectTimer(client, guild.id);

    const pending = client.voiceSessionPromises.get(guild.id);
    if (pending) {
        const session = await pending;
        if (client.voiceSessions.get(guild.id) === session && session.connection.joinConfig.channelId === channel.id) {
            return session;
        }
    }

    let session = client.voiceSessions.get(guild.id);
    let connection = getVoiceConnection(guild.id);

    if (session && (session.connection !== connection || session.connection.joinConfig.channelId !== channel.id)) {
        stopVoiceSession(client, guild.id);
        session = null;
        connection = null;
    } else if (connection && connection.joinConfig.channelId !== channel.id) {
        connection.destroy();
        connection = null;
    }

    if (!connection) {
        connection = joinVoiceChannel({
            channelId: channel.id,
            guildId: guild.id,
            adapterCreator: guild.voiceAdapterCreator,
            selfDeaf: true
        });
    }

    const connectionPromise = (async () => {
        try {
            if (connection.state.status !== VoiceConnectionStatus.Ready) {
                await entersState(connection, VoiceConnectionStatus.Ready, 15000);
            }
        } catch (error) {
            connection.destroy();
            throw error;
        }

        const currentSession = client.voiceSessions.get(guild.id);
        if (currentSession?.connection === connection) {
            return currentSession;
        }

        const player = createAudioPlayer();
        session = { connection, player, onIdle: null, onError: null };
        try {
            connection.subscribe(player);
        } catch (error) {
            connection.destroy();
            throw error;
        }
        client.voiceSessions.set(guild.id, session);

        player.on(AudioPlayerStatus.Idle, () => {
            if (client.voiceSessions.get(guild.id) !== session || !session.onIdle) {
                return;
            }
            const onIdle = session.onIdle;
            Promise.resolve().then(() => onIdle(session)).catch(error => {
                logVoiceError('Voice idle handler failed:', error);
                stopVoiceSession(client, guild.id);
            });
        });

        player.on('error', error => {
            logVoiceError('Voice player error:', error);
            const onError = session.onError;
            stopVoiceSession(client, guild.id);
            if (onError) {
                Promise.resolve().then(() => onError(error)).catch(reportError => {
                    logVoiceError('Unable to report voice player error:', reportError);
                });
            }
        });

        connection.on('error', error => {
            logVoiceError('Voice connection error:', error);
        });

        connection.on('stateChange', (_, newState) => {
            if (newState.status !== VoiceConnectionStatus.Destroyed || client.voiceSessions.get(guild.id) !== session) {
                return;
            }
            clearVoiceDisconnectTimer(client, guild.id);
            session.onIdle = null;
            session.onError = null;
            session.player.stop(true);
            client.voiceSessions.delete(guild.id);
        });

        return session;
    })();

    client.voiceSessionPromises.set(guild.id, connectionPromise);
    try {
        return await connectionPromise;
    } finally {
        if (client.voiceSessionPromises.get(guild.id) === connectionPromise) {
            client.voiceSessionPromises.delete(guild.id);
        }
    }
}

function playVoiceResource(session, resource, { onIdle, onError } = {}) {
    session.onIdle = null;
    session.onError = null;
    session.player.stop(true);
    session.onIdle = onIdle || null;
    session.onError = onError || null;
    session.player.play(resource);
}

function waitForPlayerPlaying(player, timeoutMs = 10000) {
    if (player.state.status === AudioPlayerStatus.Playing) {
        return Promise.resolve();
    }
    if (player.state.status === AudioPlayerStatus.Idle) {
        return Promise.reject(new Error('Audio player became idle before playback started.'));
    }

    return new Promise((resolve, reject) => {
        const cleanup = () => {
            clearTimeout(timer);
            player.removeListener('stateChange', onStateChange);
            player.removeListener('error', onError);
        };
        const finish = error => {
            cleanup();
            if (error) {
                reject(error);
            } else {
                resolve();
            }
        };
        const onStateChange = (_, newState) => {
            if (newState.status === AudioPlayerStatus.Playing) {
                finish();
            } else if (newState.status === AudioPlayerStatus.Idle) {
                finish(new Error('Audio player became idle before playback started.'));
            }
        };
        const onError = error => finish(error);
        const timer = setTimeout(() => {
            finish(new Error('Audio playback did not start before the timeout.'));
        }, timeoutMs);

        player.on('stateChange', onStateChange);
        player.on('error', onError);
    });
}

function scheduleVoiceDisconnect(client, guildId, delayMs, condition = () => true) {
    ensureVoiceMaps(client);
    clearVoiceDisconnectTimer(client, guildId);
    const session = client.voiceSessions.get(guildId);
    if (!session) {
        return;
    }

    const timer = setTimeout(() => {
        if (client.voiceDisconnectTimers.get(guildId) !== timer) {
            return;
        }
        client.voiceDisconnectTimers.delete(guildId);
        if (client.voiceSessions.get(guildId) !== session) {
            return;
        }
        try {
            if (condition()) {
                stopVoiceSession(client, guildId);
            }
        } catch (error) {
            logVoiceError('Voice disconnect condition failed:', error);
        }
    }, delayMs);

    client.voiceDisconnectTimers.set(guildId, timer);
}

function stopVoiceSession(client, guildId) {
    ensureVoiceMaps(client);
    clearVoiceDisconnectTimer(client, guildId);
    const session = client.voiceSessions.get(guildId);
    if (!session) {
        getVoiceConnection(guildId)?.destroy();
        return;
    }

    client.voiceSessions.delete(guildId);
    session.onIdle = null;
    session.onError = null;
    session.player.stop(true);
    if (session.connection.state.status !== VoiceConnectionStatus.Destroyed) {
        session.connection.destroy();
    }
}

module.exports = {
    clearVoiceDisconnectTimer,
    getVoiceSession,
    playVoiceResource,
    scheduleVoiceDisconnect,
    stopVoiceSession,
    waitForPlayerPlaying
};
