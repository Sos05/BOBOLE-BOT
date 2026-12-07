const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const command = require('../commandes/utilitaires/news');

test('news shows a neutral retry message when the service request fails', async t => {
    t.mock.method(axios, 'get', async () => {
        throw new Error('Service unavailable');
    });
    t.mock.method(console, 'error', () => {});

    let response;
    let deferred = false;
    const interaction = {
        options: { getInteger: () => null },
        deferReply: async () => { deferred = true; },
        editReply: async payload => { response = payload; }
    };

    await command.execute(interaction);

    assert.equal(deferred, true);
    assert.equal(response.content, 'Le service d’actualités est indisponible pour le moment. Veuillez réessayer plus tard.');
    assert.equal(response.ephemeral, true);
    assert.doesNotMatch(response.content, /\.env|clé/i);
});
