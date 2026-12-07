const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { MessageFlags } = require('discord.js');
const command = require('../commandes/ia/image');

function createInteraction() {
    const edits = [];
    const interaction = {
        edits,
        options: { getString: () => 'Un paysage' },
        user: {
            tag: 'Lecteur#1234',
            displayAvatarURL: () => 'https://example.com/avatar.png'
        },
        deferReply: async options => { interaction.deferOptions = options; },
        editReply: async payload => { edits.push(payload); }
    };
    return interaction;
}

test('image replaces private progress with the generated image', async t => {
    t.mock.method(axios, 'get', async () => ({
        data: Buffer.from('image'),
        headers: { 'content-type': 'image/png' }
    }));
    const interaction = createInteraction();

    await command.execute(interaction);

    assert.deepEqual(interaction.deferOptions, { flags: MessageFlags.Ephemeral });
    assert.equal(interaction.edits[0].content, '⏳ Génération de l’image en cours...');
    assert.equal(interaction.edits[1].content, '');
    assert.equal(interaction.edits[1].embeds.length, 1);
    assert.equal(interaction.edits[1].files.length, 1);
});

test('image replaces private progress with a private error message', async t => {
    t.mock.method(axios, 'get', async () => {
        throw new Error('Service unavailable');
    });
    t.mock.method(console, 'error', () => {});
    const interaction = createInteraction();

    await command.execute(interaction);

    assert.deepEqual(interaction.deferOptions, { flags: MessageFlags.Ephemeral });
    assert.equal(interaction.edits[0].content, '⏳ Génération de l’image en cours...');
    assert.match(interaction.edits[1].content, /erreur est survenue/);
});
