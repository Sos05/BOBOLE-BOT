const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { AudioPlayerStatus, VoiceConnectionStatus } = require('@discordjs/voice');
const { scheduleVoiceDisconnect, waitForPlayerPlaying } = require('../lib/voice');

test('playback confirmation waits until the player enters Playing', async () => {
    const player = new EventEmitter();
    player.state = { status: AudioPlayerStatus.Buffering };

    const playing = waitForPlayerPlaying(player, 100);
    const oldState = player.state;
    player.state = { status: AudioPlayerStatus.Playing };
    player.emit('stateChange', oldState, player.state);

    await playing;
});

test('playback confirmation rejects errors and idle before playback', async () => {
    const errorPlayer = new EventEmitter();
    errorPlayer.state = { status: AudioPlayerStatus.Buffering };
    const failure = new Error('player failure');
    const errored = waitForPlayerPlaying(errorPlayer, 100);
    errorPlayer.emit('error', failure);
    await assert.rejects(errored, failure);

    const idlePlayer = new EventEmitter();
    idlePlayer.state = { status: AudioPlayerStatus.Buffering };
    const stopped = waitForPlayerPlaying(idlePlayer, 100);
    const oldState = idlePlayer.state;
    idlePlayer.state = { status: AudioPlayerStatus.Idle };
    idlePlayer.emit('stateChange', oldState, idlePlayer.state);
    await assert.rejects(stopped, /idle before playback started/);
});

test('stale empty-channel disconnect timer cannot destroy a replacement session', async () => {
    let oldConnectionDestroyed = false;
    const oldSession = {
        connection: {
            state: { status: VoiceConnectionStatus.Ready },
            destroy() {
                oldConnectionDestroyed = true;
            }
        },
        player: {
            state: { status: AudioPlayerStatus.Idle },
            stop() {}
        }
    };
    const replacementSession = {
        connection: {
            state: { status: VoiceConnectionStatus.Ready },
            destroy() {}
        },
        player: {
            state: { status: AudioPlayerStatus.Idle },
            stop() {}
        }
    };
    const client = {
        voiceSessions: new Map([['guild', oldSession]]),
        voiceSessionPromises: new Map(),
        voiceDisconnectTimers: new Map()
    };

    scheduleVoiceDisconnect(client, 'guild', 5);
    client.voiceSessions.set('guild', replacementSession);
    await new Promise(resolve => setTimeout(resolve, 15));

    assert.equal(oldConnectionDestroyed, false);
    assert.equal(client.voiceSessions.get('guild'), replacementSession);
});
