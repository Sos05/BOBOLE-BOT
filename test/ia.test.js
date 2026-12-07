const test = require('node:test');
const assert = require('node:assert/strict');
const { MessageFlags } = require('discord.js');
const { GoogleGenerativeAI } = require('@google/generative-ai');

let generatedText = 'Réponse de Gemini.';
let generationError = null;
const originalGetGenerativeModel = GoogleGenerativeAI.prototype.getGenerativeModel;
GoogleGenerativeAI.prototype.getGenerativeModel = () => ({
    generateContent: async () => {
        if (generationError) throw generationError;
        return { response: { text: () => generatedText } };
    }
});
const command = require('../commandes/ia/ask');
GoogleGenerativeAI.prototype.getGenerativeModel = originalGetGenerativeModel;

function createInteraction() {
    const edits = [];
    const followUps = [];
    const interaction = {
        edits,
        followUps,
        options: {
            getString: () => 'Question',
            getAttachment: () => null
        },
        user: {
            tag: 'Lecteur#1234',
            displayAvatarURL: () => 'https://example.com/avatar.png'
        },
        deferReply: async options => { interaction.deferOptions = options; },
        editReply: async payload => { edits.push(payload); },
        followUp: async payload => { followUps.push(payload); }
    };
    return interaction;
}

test('ia keeps the progress, final answer, and answer follow-ups private', async () => {
    generatedText = 'Réponse de Gemini. '.repeat(5000);
    generationError = null;
    const interaction = createInteraction();

    await command.execute(interaction);

    assert.deepEqual(interaction.deferOptions, { flags: MessageFlags.Ephemeral });
    assert.equal(interaction.edits[0].content, '⏳ Gemini réfléchit à votre question...');
    assert.equal(interaction.edits[1].content, '');
    assert.ok(interaction.edits[1].embeds.length > 0);
    assert.ok(interaction.followUps.length > 0);
    assert.ok(interaction.followUps.every(payload => payload.flags === MessageFlags.Ephemeral));
});

test('ia replaces private progress with a private error message', async t => {
    generationError = new Error('Generation failed');
    const interaction = createInteraction();
    t.mock.method(console, 'error', () => {});

    await command.execute(interaction);

    assert.equal(interaction.edits[0].content, '⏳ Gemini réfléchit à votre question...');
    assert.equal(interaction.edits[1].content, '❌ Une erreur est survenue.');
    generationError = null;
});
