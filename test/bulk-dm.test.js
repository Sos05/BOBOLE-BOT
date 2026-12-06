const test = require('node:test');
const assert = require('node:assert/strict');
const { sendToMembers } = require('../lib/bulk-dm');

test('bulk DM uses bounded concurrency and reports partial failures', async () => {
    let active = 0;
    let peak = 0;
    const members = Array.from({ length: 8 }, (_, index) => ({
        send: async () => {
            active += 1;
            peak = Math.max(peak, active);
            await new Promise(resolve => setTimeout(resolve, 2));
            active -= 1;
            if (index % 3 === 0) {
                throw new Error('DM unavailable');
            }
        }
    }));

    const result = await sendToMembers(members, 'Hello', 2);

    assert.equal(peak, 2);
    assert.deepEqual(result, { attempted: 8, sent: 5, failed: 3 });
});
