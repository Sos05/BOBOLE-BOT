function logSafeError(context, error) {
    const details = {};
    if (error && typeof error === 'object') {
        if (typeof error.name === 'string') {
            details.name = error.name;
        }
        if (typeof error.code === 'string' || typeof error.code === 'number') {
            details.code = error.code;
        }
        const status = error.status ?? error.response?.status;
        if (Number.isInteger(status)) {
            details.status = status;
        }
    }

    console.error(context, Object.keys(details).length ? details : { name: 'UnknownError' });
}

module.exports = { logSafeError };
