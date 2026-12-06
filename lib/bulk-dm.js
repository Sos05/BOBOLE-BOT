async function sendToMembers(members, message, concurrency = 5) {
    if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
        throw new RangeError('concurrency must be a positive safe integer.');
    }

    const queue = [...members];
    const result = { attempted: queue.length, sent: 0, failed: 0 };
    let nextIndex = 0;
    const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
        while (nextIndex < queue.length) {
            const member = queue[nextIndex];
            nextIndex += 1;
            try {
                await member.send(message);
                result.sent += 1;
            } catch {
                result.failed += 1;
            }
        }
    });

    await Promise.all(workers);
    return result;
}

module.exports = { sendToMembers };
