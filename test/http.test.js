const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const { downloadBuffer } = require('../lib/http');

test('bounded downloads reject non-HTTPS and unexpected hosts before requesting', async () => {
    const originalGet = axios.get;
    let requested = false;
    axios.get = async () => {
        requested = true;
        throw new Error('Unexpected request');
    };

    try {
        await assert.rejects(downloadBuffer('http://cdn.discordapp.com/file.png'), /HTTPS/);
        await assert.rejects(
            downloadBuffer('https://example.com/file.png', { allowedHosts: ['cdn.discordapp.com'] }),
            /host is not allowed/
        );
        assert.equal(requested, false);
    } finally {
        axios.get = originalGet;
    }
});

test('bounded downloads set limits and reject oversized or unsupported responses', async () => {
    const originalGet = axios.get;
    let contentType = 'image/png';
    axios.get = async (_, options) => {
        assert.equal(options.timeout, 1000);
        assert.equal(options.maxContentLength, options.maxBodyLength);
        assert.equal(options.maxRedirects, 0);
        return {
            data: Buffer.from('four'),
            headers: { 'content-type': contentType }
        };
    };

    try {
        await assert.rejects(
            downloadBuffer('https://cdn.discordapp.com/file.png', {
                maxBytes: 3,
                timeoutMs: 1000,
                allowedHosts: ['cdn.discordapp.com']
            }),
            /exceeds 3 bytes/
        );
        contentType = 'text/html';
        await assert.rejects(
            downloadBuffer('https://cdn.discordapp.com/file.png', {
                maxBytes: 5,
                timeoutMs: 1000,
                allowedContentTypes: ['image/'],
                allowedHosts: ['cdn.discordapp.com']
            }),
            /content type is not allowed/
        );
    } finally {
        axios.get = originalGet;
    }
});

test('bounded downloads retry a temporary server error when requested', async () => {
    const originalGet = axios.get;
    let attempts = 0;
    axios.get = async () => {
        attempts += 1;
        if (attempts === 1) {
            const error = new Error('Temporary service failure');
            error.response = { status: 503 };
            throw error;
        }
        return {
            data: Buffer.from('ok'),
            headers: { 'content-type': 'image/png' }
        };
    };

    try {
        const result = await downloadBuffer('https://image.pollinations.ai/prompt/test', {
            maxBytes: 10,
            allowedHosts: ['image.pollinations.ai'],
            allowedContentTypes: ['image/png'],
            retries: 1
        });
        assert.equal(attempts, 2);
        assert.equal(result.buffer.toString(), 'ok');
    } finally {
        axios.get = originalGet;
    }
});
