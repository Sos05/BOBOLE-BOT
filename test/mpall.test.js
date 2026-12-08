const test = require('node:test');
const assert = require('node:assert/strict');
const command = require('../commandes/admin/mpall');

function createCommandInteraction(members, message = 'Hello') {
    const edits = [];
    let fetched = false;
    const interaction = {
        isButton: () => false,
        inGuild: () => true,
        user: { id: 'admin-user' },
        memberPermissions: { has: () => true },
        guild: {
            members: {
                get cache() {
                    throw new Error('The cache must not be used.');
                },
                fetch: async () => {
                    fetched = true;
                    return members;
                }
            }
        },
        options: { getString: () => message },
        deferReply: async () => {},
        editReply: async payload => {
            edits.push(payload);
            return payload;
        }
    };

    return {
        interaction,
        edits,
        wasFetched: () => fetched
    };
}

function createButtonInteraction(customId, userId = 'admin-user') {
    const updates = [];
    const replies = [];
    const edits = [];
    return {
        interaction: {
            isButton: () => true,
            customId,
            user: { id: userId },
            reply: async payload => { replies.push(payload); },
            update: async payload => { updates.push(payload); },
            editReply: async payload => { edits.push(payload); }
        },
        updates,
        replies,
        edits
    };
}

function getButtonId(preview, index) {
    return preview.components[0].components[index].data.custom_id;
}

test('mpall previews the exact message and recipient count without sending before confirmation', async () => {
    const sentTo = [];
    const members = new Map([
        ['cached-user', { user: { bot: false }, send: async message => { sentTo.push(['cached-user', message]); } }],
        ['uncached-user', { user: { bot: false }, send: async message => { sentTo.push(['uncached-user', message]); } }],
        ['bot-user', { user: { bot: true }, send: async () => { sentTo.push(['bot-user']); } }]
    ]);
    const { interaction, edits, wasFetched } = createCommandInteraction(members, '@everyone Hello');

    await command.execute(interaction);

    const preview = edits[0];
    assert.equal(wasFetched(), true);
    assert.deepEqual(sentTo, []);
    assert.match(preview.embeds[0].data.title, /2 destinataire/);
    assert.equal(preview.embeds[0].data.description, '@everyone Hello');
    assert.deepEqual(preview.allowedMentions, { parse: [] });
    assert.equal(preview.components[0].components[0].data.label, 'Envoyer');
    assert.equal(preview.components[0].components[1].data.label, 'Annuler');

    const confirmation = createButtonInteraction(getButtonId(preview, 0));
    confirmation.interaction.update = async payload => {
        confirmation.updates.push(payload);
        assert.deepEqual(sentTo, []);
    };
    await command.execute(confirmation.interaction);

    assert.deepEqual(sentTo, [
        ['cached-user', '@everyone Hello'],
        ['uncached-user', '@everyone Hello']
    ]);
    assert.deepEqual(confirmation.updates[0].components, []);
    assert.equal(confirmation.edits[0].content, '✅ DM envoyés : 2/2.');

    const repeatedClick = createButtonInteraction(getButtonId(preview, 0));
    await command.execute(repeatedClick.interaction);
    assert.equal(repeatedClick.replies.length, 1);
    assert.equal(sentTo.length, 2);
});

test('mpall reports partial delivery with the existing failure summary', async () => {
    const members = new Map([
        ['failed-user', { user: { bot: false }, send: async () => { throw new Error('DM unavailable'); } }],
        ['success-user', { user: { bot: false }, send: async () => {} }]
    ]);
    const { interaction, edits } = createCommandInteraction(members);
    await command.execute(interaction);

    const preview = edits[0];
    const confirmation = createButtonInteraction(getButtonId(preview, 0));
    await command.execute(confirmation.interaction);

    assert.equal(confirmation.edits[0].content, '⚠️ DM envoyés : 1/2 (1 échec).');
});

test('mpall cancellation removes buttons and sends no DMs', async () => {
    let sends = 0;
    const members = new Map([
        ['user', { user: { bot: false }, send: async () => { sends += 1; } }]
    ]);
    const { interaction, edits } = createCommandInteraction(members);
    await command.execute(interaction);

    const preview = edits[0];
    const cancellation = createButtonInteraction(getButtonId(preview, 1));
    await command.execute(cancellation.interaction);

    assert.equal(sends, 0);
    assert.deepEqual(cancellation.updates[0].components, []);
    assert.match(cancellation.updates[0].content, /annulé/);
});

test('mpall preview expires after 60 seconds without sending DMs', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let sends = 0;
    const members = new Map([
        ['user', { user: { bot: false }, send: async () => { sends += 1; } }]
    ]);
    const { interaction, edits } = createCommandInteraction(members);
    await command.execute(interaction);

    t.mock.timers.tick(60_000);
    await Promise.resolve();

    assert.equal(sends, 0);
    assert.deepEqual(edits[1].components, []);
    assert.match(edits[1].content, /expiré/);
});

test('mpall confirmation only accepts the administrator who started the command', async () => {
    let sends = 0;
    const members = new Map([
        ['user', { user: { bot: false }, send: async () => { sends += 1; } }]
    ]);
    const { interaction, edits } = createCommandInteraction(members);
    await command.execute(interaction);

    const preview = edits[0];
    const unauthorizedClick = createButtonInteraction(getButtonId(preview, 0), 'another-user');
    await command.execute(unauthorizedClick.interaction);

    assert.equal(sends, 0);
    assert.match(unauthorizedClick.replies[0].content, /Seul l’administrateur/);

    const authorizedClick = createButtonInteraction(getButtonId(preview, 0));
    await command.execute(authorizedClick.interaction);
    assert.equal(sends, 1);
});

test('mpall explains the privileged-intent requirement when member fetching fails', async () => {
    let reply;
    const interaction = {
        isButton: () => false,
        inGuild: () => true,
        user: { id: 'admin-user' },
        memberPermissions: { has: () => true },
        guild: { members: { fetch: async () => { throw new Error('Missing privileged intent'); } } },
        options: { getString: () => 'Hello' },
        deferReply: async () => {},
        editReply: async payload => { reply = payload.content; }
    };

    await command.execute(interaction);

    assert.match(reply, /Server Members/);
});
