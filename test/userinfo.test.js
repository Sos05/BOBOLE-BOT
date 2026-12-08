const test = require('node:test');
const assert = require('node:assert/strict');
const { Collection } = require('discord.js');
const command = require('../commandes/utilitaires/userinfo');

function createInteraction(roles) {
    const roleCache = new Collection(roles.map((role, index) => [role.id || `role-${index}`, role]));
    const payloads = [];
    const user = {
        id: 'target-user',
        username: 'Target',
        createdTimestamp: 1_600_000_000_000,
        displayAvatarURL: () => 'https://example.test/avatar.png'
    };
    const member = {
        joinedTimestamp: 1_650_000_000_000,
        premiumSince: null,
        roles: { cache: roleCache }
    };
    const interaction = {
        options: { getUser: () => null },
        user,
        guild: { members: { cache: new Collection([[user.id, member]]) } },
        client: { user: { displayAvatarURL: () => 'https://example.test/bot.png' } },
        reply: async payload => { payloads.push(payload); }
    };

    return { interaction, payloads };
}

function makeRole(id, name) {
    return {
        id,
        name,
        toString: () => `<@&${id}>`
    };
}

function getRoleFields(payload) {
    return payload.embeds[0].data.fields.filter(field => field.name.startsWith('🎭 Rôles'));
}

test('userinfo lists each role on its own readable line', async () => {
    const roles = [
        makeRole('123456789012345678', '@everyone'),
        makeRole('223456789012345678', 'Admin'),
        makeRole('323456789012345678', 'Member')
    ];
    const { interaction, payloads } = createInteraction(roles);

    await command.execute(interaction);

    const [roleField] = getRoleFields(payloads[0]);
    assert.equal(roleField.name, '🎭 Rôles (2)');
    assert.equal(roleField.value, '<@&223456789012345678>\n<@&323456789012345678>');
    assert.equal(roleField.inline, false);
    assert.equal(payloads[0].files, undefined);
});

test('userinfo splits role lists across fields without breaking role entries', async () => {
    const roles = [makeRole('123456789012345678', '@everyone')];
    for (let index = 0; index < 60; index += 1) {
        roles.push(makeRole(`${String(index + 1).padStart(18, '0')}`, `Role ${index + 1}`));
    }
    const { interaction, payloads } = createInteraction(roles);

    await command.execute(interaction);

    const roleFields = getRoleFields(payloads[0]);
    assert.ok(roleFields.length > 1);
    assert.ok(roleFields.every(field => field.value.length <= 1024));
    assert.deepEqual(roleFields.flatMap(field => field.value.split('\n')), roles.slice(1).map(role => role.toString()));
    assert.equal(payloads[0].files, undefined);
});

test('userinfo attaches the complete role list when it exceeds embed text limits', async () => {
    const roles = [makeRole('123456789012345678', '@everyone')];
    for (let index = 0; index < 250; index += 1) {
        roles.push(makeRole(String(index + 1).padStart(18, '0'), `Role ${index + 1}`));
    }
    const { interaction, payloads } = createInteraction(roles);

    await command.execute(interaction);

    const payload = payloads[0];
    const [roleField] = getRoleFields(payload);
    const attachedRoles = payload.files[0].attachment.toString('utf8').split('\n');

    assert.match(roleField.value, /roles\.txt/);
    assert.equal(payload.files[0].name, 'roles.txt');
    assert.deepEqual(attachedRoles, roles.slice(1).map(role => role.toString()));
});

test('userinfo preserves the no-role display', async () => {
    const { interaction, payloads } = createInteraction([makeRole('123456789012345678', '@everyone')]);

    await command.execute(interaction);

    assert.equal(getRoleFields(payloads[0])[0].value, 'Aucun rôle');
});
