const test = require('node:test');
const assert = require('node:assert/strict');
const command = require('../commandes/utilitaires/selfdeco');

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
