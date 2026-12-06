require('dotenv').config();
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v10');
const fs = require('fs');
const path = require('path');
const { logSafeError } = require('./lib/logger');

const commands = [];

const commandFolders = fs.readdirSync(path.join(__dirname, 'commandes'));

for (const folder of commandFolders) {
  const folderPath = path.join(__dirname, 'commandes', folder);
  const commandFiles = fs.readdirSync(folderPath).filter(file => file.endsWith('.js'));

  for (const file of commandFiles) {
    const command = require(path.join(folderPath, file));
    commands.push(command.data.toJSON());
  }
}

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log('🌍 Déploiement global des commandes slash...');
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );
    console.log('✅ Commandes globales déployées avec succès !');
  } catch (error) {
    logSafeError('Global command deployment failed:', error);
    process.exitCode = 1;
  }
})();
