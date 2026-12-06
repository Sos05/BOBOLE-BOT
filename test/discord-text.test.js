const test = require('node:test');
const assert = require('node:assert/strict');
const { batchEmbeds, splitText } = require('../lib/discord-text');

test('text chunks stay within the configured limit and balance code fences', () => {
    const text = `Intro\n\`\`\`js\n${'const value = 42;\n'.repeat(900)}\`\`\nOutro`;
    const chunks = splitText(text, 3900);

    assert.ok(chunks.length > 1);
    for (const chunk of chunks) {
        assert.ok(chunk.length <= 3900);
        assert.equal((chunk.match(/```/g) || []).length % 2, 0);
    }
});

test('embed batches respect count and aggregate text limits', () => {
    const embeds = Array.from({ length: 25 }, () => ({ description: 'short' }));
    assert.deepEqual(batchEmbeds(embeds).map(batch => batch.length), [10, 10, 5]);

    const largeEmbeds = Array.from({ length: 7 }, () => ({ description: 'x'.repeat(2000) }));
    const batches = batchEmbeds(largeEmbeds);
    assert.deepEqual(batches.map(batch => batch.length), [3, 3, 1]);
    for (const batch of batches) {
        assert.ok(batch.reduce((total, embed) => total + embed.description.length, 0) <= 6000);
    }
});
