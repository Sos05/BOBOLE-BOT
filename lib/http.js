const axios = require('axios');

async function downloadBuffer(url, {
    maxBytes = 5 * 1024 * 1024,
    timeoutMs = 10000,
    allowedContentTypes,
    allowedHosts,
    retries = 0
} = {}) {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:') {
        throw new Error('Only HTTPS downloads are allowed.');
    }
    if (allowedHosts && !allowedHosts.includes(parsedUrl.hostname)) {
        throw new Error('The download host is not allowed.');
    }
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
        throw new RangeError('maxBytes must be a positive safe integer.');
    }

    let response;
    for (let attempt = 0; ; attempt += 1) {
        try {
            response = await axios.get(parsedUrl.href, {
                responseType: 'arraybuffer',
                timeout: timeoutMs,
                maxContentLength: maxBytes,
                maxBodyLength: maxBytes,
                maxRedirects: 0
            });
            break;
        } catch (error) {
            if (attempt >= retries || ![502, 503, 504].includes(error?.response?.status)) {
                throw error;
            }
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }
    const buffer = Buffer.from(response.data);
    if (buffer.length > maxBytes) {
        throw new Error(`The download exceeds ${maxBytes} bytes.`);
    }

    const contentType = (response.headers['content-type'] || '')
        .split(';', 1)[0]
        .trim()
        .toLowerCase();
    if (allowedContentTypes && !allowedContentTypes.some(allowed => (
        allowed.endsWith('/') ? contentType.startsWith(allowed) : contentType === allowed
    ))) {
        throw new Error('The response content type is not allowed.');
    }

    return { buffer, contentType };
}

module.exports = { downloadBuffer };
