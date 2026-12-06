const test = require('node:test');
const assert = require('node:assert/strict');
const command = require('../commandes/admin/mpall');

test('mpall fetches all members and returns a concise result', async () => {
    const sentTo = [];
    let fetched = false;
    let reply;
    const members = new Map([
        ['cached-user', { user: { bot: false }, send: async () => { sentTo.push('cached-user'); } }],
        ['uncached-user', { user: { bot: false }, send: async () => { sentTo.push('uncached-user'); } }],
        ['bot-user', { user: { bot: true }, send: async () => { sentTo.push('bot-user'); } }]
    ]);
    const interaction = {
        inGuild: () => true,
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
        options: { getString: () => 'Hello' },
        deferReply: async () => {},
        editReply: async payload => { reply = payload.content; }
    };

    await command.execute(interaction);

    assert.equal(fetched, true);
    assert.deepEqual(sentTo.sort(), ['cached-user', 'uncached-user']);
    assert.equal(reply, '✅ DM envoyés : 2/2.');
});

test('mpall explains the privileged-intent requirement when member fetching fails', async () => {
    let reply;
    const interaction = {
        inGuild: () => true,
        memberPermissions: { has: () => true },
        guild: { members: { fetch: async () => { throw new Error('Missing privileged intent'); } } },
        options: { getString: () => 'Hello' },
        deferReply: async () => {},
        editReply: async payload => { reply = payload.content; }
    };

    await command.execute(interaction);

    assert.match(reply, /Server Members/);
});
