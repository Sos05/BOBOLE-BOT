const test = require('node:test');
const assert = require('node:assert/strict');
const command = require('../commandes/utilitaires/fake');

test('fake command deletes its temporary webhook after sending', async () => {
    let deleteCount = 0;
    let replyContent;
    const interaction = {
        inGuild: () => true,
        options: {
            getMember: () => ({
                displayName: 'Member',
                user: { displayAvatarURL: () => 'https://cdn.discordapp.com/avatar.png' }
            }),
            getString: () => 'Message',
            getAttachment: () => null
        },
        channel: {
            createWebhook: async () => ({
                send: async () => {},
                delete: async () => { deleteCount += 1; }
            })
        },
        deferReply: async () => {},
        editReply: async payload => { replyContent = payload.content; }
    };

    await command.execute(interaction);

    assert.equal(deleteCount, 1);
    assert.match(replyContent, /envoyé avec succès/);
});
