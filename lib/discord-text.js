function findChunkEnd(text, maxLength) {
    if (text.length <= maxLength) {
        return text.length;
    }

    const newline = text.lastIndexOf('\n', maxLength - 1);
    const space = text.lastIndexOf(' ', maxLength - 1);
    const boundary = Math.max(newline, space);
    return boundary > Math.floor(maxLength / 2) ? boundary + 1 : maxLength;
}

function splitText(text, maxLength = 3900) {
    const chunks = [];
    let remaining = String(text || '');
    let openFence = null;

    while (remaining.length > 0) {
        const prefix = openFence === null ? '' : `\`\`\`${openFence}\n`;
        const available = maxLength - prefix.length - 4;
        if (available < 1) {
            throw new RangeError('maxLength is too small to preserve code fences.');
        }

        let end = findChunkEnd(remaining, available);
        const markerStart = remaining.lastIndexOf('```', end - 1);
        if (markerStart >= end - 2 && markerStart > 0) {
            end = markerStart;
        }
        if (end < 1) {
            end = findChunkEnd(remaining, available);
        }

        const chunk = remaining.slice(0, end);
        remaining = remaining.slice(end);
        const fencePattern = /```([^\r\n`]*)/g;
        let match;
        while ((match = fencePattern.exec(chunk)) !== null) {
            if (openFence === null) {
                openFence = match[1].trim();
            } else {
                openFence = null;
            }
        }

        chunks.push(`${prefix}${chunk}${openFence === null ? '' : '\n```'}`);
    }

    return chunks;
}

function getEmbedTextLength(embed) {
    const data = typeof embed.toJSON === 'function' ? embed.toJSON() : embed;
    return (data.title || '').length
        + (data.description || '').length
        + (data.author?.name || '').length
        + (data.footer?.text || '').length
        + (data.fields || []).reduce((total, field) => total + field.name.length + field.value.length, 0);
}

function batchEmbeds(embeds, maxEmbeds = 10, maxTextLength = 6000) {
    const batches = [];
    let batch = [];
    let batchTextLength = 0;

    for (const embed of embeds) {
        const textLength = getEmbedTextLength(embed);
        if (textLength > maxTextLength) {
            throw new RangeError('An embed exceeds the aggregate text limit.');
        }
        if (batch.length && (batch.length >= maxEmbeds || batchTextLength + textLength > maxTextLength)) {
            batches.push(batch);
            batch = [];
            batchTextLength = 0;
        }
        batch.push(embed);
        batchTextLength += textLength;
    }

    if (batch.length) {
        batches.push(batch);
    }

    return batches;
}

module.exports = { batchEmbeds, splitText };
