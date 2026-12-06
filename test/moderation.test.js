const test = require('node:test');
const assert = require('node:assert/strict');
const { PermissionsBitField } = require('discord.js');
const { requireGuildInteraction } = require('../lib/interaction');

test('guild-only guard responds safely outside a server', async () => {
    let response;
    const interaction = {
        inGuild: () => false,
        isRepliable: () => true,
        reply: async payload => {
            response = payload;
        }
    };

    assert.equal(await requireGuildInteraction(interaction), false);
    assert.match(response.content, /serveur/);
});

test('ban fetches a member even when it is not cached', async () => {
    const command = require('../commandes/admin/ban');
    let fetched;
    let banned = false;
    let response;
    const user = { id: 'target', tag: 'target', displayAvatarURL: () => 'https://example.test/avatar.png' };
    const member = {
        ban: async () => {
            banned = true;
        }
    };
    const interaction = {
        inGuild: () => true,
        memberPermissions: {
            has: permission => permission === PermissionsBitField.Flags.BanMembers
        },
        guild: {
            members: {
                cache: new Map(),
                fetch: async (id, options) => {
                    fetched = { id, options };
                    return member;
                }
            }
        },
        options: {
            getUser: () => user,
            getString: () => 'test reason'
        },
        user: { tag: 'moderator', displayAvatarURL: () => 'https://example.test/moderator.png' },
        reply: async payload => {
            response = payload;
        }
    };

    await command.execute(interaction);

    assert.equal(fetched.id, user.id);
    assert.equal(fetched.options.force, true);
    assert.equal(banned, true);
    assert.equal(response.embeds.length, 1);
});

test('mute requires ModerateMembers and fetches the target member', async () => {
    const command = require('../commandes/admin/mute');
    let checkedPermission;
    let fetched;
    let timeout;
    let response;
    const user = { id: 'target', tag: 'target' };
    const member = {
        isCommunicationDisabled: () => false,
        timeout: async (duration, reason) => {
            timeout = { duration, reason };
        }
    };
    const interaction = {
        inGuild: () => true,
        memberPermissions: {
            has: permission => {
                checkedPermission = permission;
                return true;
            }
        },
        guild: {
            members: {
                fetch: async (id, options) => {
                    fetched = { id, options };
                    return member;
                }
            }
        },
        options: {
            getUser: () => user,
            getString: name => name === 'temps' ? '1h' : 'test reason'
        },
        user: { tag: 'moderator' },
        client: { user: { displayAvatarURL: () => 'https://example.test/bot.png' } },
        reply: async payload => {
            response = payload;
        }
    };

    await command.execute(interaction);

    assert.equal(checkedPermission, PermissionsBitField.Flags.ModerateMembers);
    assert.equal(fetched.id, user.id);
    assert.equal(fetched.options.force, true);
    assert.deepEqual(timeout, { duration: 60 * 60 * 1000, reason: 'test reason' });
    assert.equal(response.embeds.length, 1);
});
