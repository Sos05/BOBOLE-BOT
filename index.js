require('dotenv').config();
const { Client, GatewayIntentBits, Collection, ActivityType, MessageFlags } = require('discord.js');
const fs = require('fs');
const status = { status: "online" };
const path = require('path');
const { Player } = require('discord-player');
const { clearVoiceDisconnectTimer, scheduleVoiceDisconnect } = require('./lib/voice');
const { respondSafely } = require('./lib/interaction');
const { logSafeError } = require('./lib/logger');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMembers
    ]
});

client.player = new Player(client, {
    ytdlOptions: {
        quality: "highestaudio",
        filter: "audioonly",
        highWaterMark: 1 << 25
    }
});

client.commands = new Collection();
client.queue = new Collection();
client.timeouts = new Collection();
client.voiceSessions = new Map();
client.voiceSessionPromises = new Map();
client.voiceDisconnectTimers = new Map();

const commandFolders = fs.readdirSync(path.join(__dirname, 'commandes'));
for (const folder of commandFolders) {
    const folderPath = path.join(__dirname, 'commandes', folder);
    const commandFiles = fs.readdirSync(folderPath).filter(file => file.endsWith('.js'));

    for (const file of commandFiles) {
        const command = require(path.join(folderPath, file));
        if ('data' in command && 'execute' in command) {
            client.commands.set(command.data.name, command);
        } else {
            console.log(`[ATTENTION] La commande à ${path.join(folderPath, file)} est invalide.`);
        }
    }
}

client.once('clientReady', (readyClient) => {
    console.log(`✅ Bot en ligne en tant que ${readyClient.user.tag}`);
    readyClient.user.setPresence({ status: status.status });
    readyClient.user.setActivity({ name: "sur le port 22", type: ActivityType.Listening });
    console.log(`🎮 Statut : ${readyClient.user.presence.status} | Activité : ${readyClient.user.presence.activities[0].name}`);
});

client.on('voiceStateUpdate', (oldState, newState) => {
    const guildId = oldState.guild.id;
    const session = client.voiceSessions.get(guildId);
    if (!session) {
        return;
    }

    const voiceChannelId = session.connection.joinConfig.channelId;
    if (newState.channelId === voiceChannelId) {
        clearVoiceDisconnectTimer(client, guildId);
        return;
    }
    if (oldState.channelId !== voiceChannelId) {
        return;
    }

    const channel = oldState.guild.channels.cache.get(voiceChannelId);
    if (!channel || channel.members.some(member => !member.user.bot)) {
        return;
    }

    scheduleVoiceDisconnect(client, guildId, 30 * 60 * 1000, () => {
        const currentChannel = oldState.guild.channels.cache.get(voiceChannelId);
        return Boolean(currentChannel && !currentChannel.members.some(member => !member.user.bot));
    });
});

client.on('interactionCreate', async (interaction) => {
    if (interaction.isCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;
        try {
            await command.execute(interaction);
        } catch (error) {
            logSafeError('Command execution failed:', error);
            await respondSafely(interaction, { content: 'Une erreur est survenue.', flags: MessageFlags.Ephemeral });
        }
        return;
    }

    if (interaction.isButton() || interaction.isStringSelectMenu()) {
        const customId = interaction.customId;
        const commandName = customId.split('_')[0];
        const command = client.commands.get(commandName);

        if (!command) {
            logSafeError('No command found for component:', { name: 'UnknownCommand' });
            return respondSafely(interaction, { content: 'Une erreur est survenue.', flags: MessageFlags.Ephemeral });
        }

        try {
            await command.execute(interaction);
        } catch (error) {
            logSafeError('Component execution failed:', error);
            await respondSafely(interaction, { content: 'Une erreur est survenue.', flags: MessageFlags.Ephemeral });
        }
    }
});

client.login(process.env.TOKEN);