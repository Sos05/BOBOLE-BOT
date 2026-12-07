const test = require('node:test');
const assert = require('node:assert/strict');
const command = require('../commandes/utilitaires/selfdeco');

test('selfdeco option explains the duration and maximum in plain language', () => {
    const duration = command.data.toJSON().options.find(option => option.name === 'duree');

    assert.match(duration.description, /10s, 5m, 2h ou 1d/);
    assert.match(duration.description, /maximum ~24 jours et 20 heures/);
    assert.doesNotMatch(duration.description, /Node|ms/);
    assert.ok(duration.description.length <= 100);
});

test('selfdeco accepts one day without changing its maximum timer duration', async t => {
    let scheduledDelay;
    t.mock.method(globalThis, 'setTimeout', (callback, delay) => {
        scheduledDelay = delay;
        return { callback, delay };
    });

    const timeouts = new Map();
    const interaction = {
        client: { timeouts },
        guild: { id: 'guild-1', members: { fetch: async () => ({}) } },
        member: { voice: { channel: { id: 'voice-1', name: 'voice' } } },
        user: { id: 'user-1' },
        options: { getString: () => '1d' },
        inGuild: () => true,
        isButton: () => false,
        reply: async () => {}
    };

    await command.execute(interaction);

    assert.equal(scheduledDelay, 24 * 60 * 60 * 1000);
    assert.equal(scheduledDelay <= 2147483647, true);
    assert.ok(timeouts.has('guild-1:user-1'));
});

test('selfdeco replaces a prior timer and removes the finished timer', async () => {
    let fetchCount = 0;
    const timeouts = new Map();
    const guild = {
        id: 'guild-1',
        members: {
            fetch: async () => {
                fetchCount += 1;
                return { voice: { channelId: null } };
            }
        }
    };
    const interaction = {
        client: { timeouts },
        guild,
        member: { voice: { channel: { id: 'voice-1', name: 'voice' } } },
        user: { id: 'user-1' },
        options: { getString: () => '1s' },
        inGuild: () => true,
        isButton: () => false,
        reply: async () => {}
    };

    await command.execute(interaction);
    const firstTimer = timeouts.get('guild-1:user-1');
    await command.execute(interaction);
    const replacementTimer = timeouts.get('guild-1:user-1');

    assert.notEqual(replacementTimer.token, firstTimer.token);
    assert.notEqual(replacementTimer.timer, firstTimer.timer);
    await command.execute({
        client: { timeouts },
        guildId: 'guild-1',
        user: { id: 'user-1' },
        inGuild: () => true,
        isButton: () => true,
        customId: `selfdeco_cancel:guild-1:${firstTimer.token}`,
        update: async () => {}
    });
    assert.equal(timeouts.get('guild-1:user-1').timer, replacementTimer.timer);

    await new Promise(resolve => setTimeout(resolve, 1100));
    assert.equal(fetchCount, 1);
    assert.equal(timeouts.has('guild-1:user-1'), false);
});
