const { MessageFlags } = require('discord.js');
const { logSafeError } = require('./logger');

async function respondSafely(interaction, payload) {
    if (!interaction.isRepliable?.()) {
        return false;
    }

    try {
        if (interaction.deferred || interaction.replied) {
            await interaction.followUp(payload);
        } else {
            await interaction.reply(payload);
        }
        return true;
    } catch (error) {
        logSafeError('Unable to acknowledge interaction:', error);
        return false;
    }
}

async function requireGuildInteraction(interaction) {
    if (interaction.inGuild()) {
        return true;
    }

    await respondSafely(interaction, {
        content: 'Cette commande doit être utilisée dans un serveur.',
        flags: MessageFlags.Ephemeral
    });
    return false;
}

module.exports = { requireGuildInteraction, respondSafely };
