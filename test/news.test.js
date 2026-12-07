const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { MessageFlags } = require('discord.js');
const command = require('../commandes/utilitaires/news');

test('news shows a neutral retry message when the service request fails', async t => {
    t.mock.method(axios, 'get', async () => {
        throw new Error('Service unavailable');
    });
    t.mock.method(console, 'error', () => {});

    const edits = [];
    let deferOptions;
    const interaction = {
        options: { getInteger: () => null },
        deferReply: async options => { deferOptions = options; },
        editReply: async payload => { edits.push(payload); }
    };

    await command.execute(interaction);

    assert.deepEqual(deferOptions, { flags: MessageFlags.Ephemeral });
    assert.equal(edits[0].content, '⏳ Recherche des actualités en cours...');
    assert.equal(edits[1].content, 'Le service d’actualités est indisponible pour le moment. Veuillez réessayer plus tard.');
    assert.equal('ephemeral' in edits[1], false);
    assert.doesNotMatch(edits[1].content, /\.env|clé/i);
});

test('news replaces its private progress status with private articles', async t => {
    t.mock.method(axios, 'get', async () => ({
        data: {
            status: 'ok',
            totalResults: 1,
            articles: [{
                source: { name: 'Source' },
                title: 'Titre',
                description: 'Résumé',
                url: 'https://example.com/article'
            }]
        }
    }));

    const edits = [];
    const interaction = {
        options: { getInteger: () => null },
        client: { user: { displayAvatarURL: () => 'https://example.com/avatar.png' } },
        user: { username: 'Lecteur' },
        deferReply: async options => { interaction.deferOptions = options; },
        editReply: async payload => { edits.push(payload); }
    };

    await command.execute(interaction);

    assert.deepEqual(interaction.deferOptions, { flags: MessageFlags.Ephemeral });
    assert.equal(edits[0].content, '⏳ Recherche des actualités en cours...');
    assert.equal(edits[1].content, '');
    assert.equal(edits[1].embeds.length, 1);
});
