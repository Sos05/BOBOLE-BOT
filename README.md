# 🤖 BOBOLE-BOT
Documentation du bot Discord

---

## 📜 Informations légales

- [Politique de confidentialité](https://Sos05.github.io/BOBOLE-BOT/privacy)
- [Conditions d’utilisation](https://Sos05.github.io/BOBOLE-BOT/terms)

---

## 📌 Installer le bot

1. **Créer une application Discord**
   - Ouvrez le [portail développeur Discord](https://discord.com/developers/applications).
   - Créez une application.
   - Notez le **jeton du bot** et l’**ID de l’application**.

2. **Installer Node.js**
   - Téléchargez et installez [Node.js](https://nodejs.org/).
   - Clonez ou téléchargez le dépôt du bot sur votre ordinateur.
   - Ouvrez un terminal dans le dossier du bot et exécutez :
     ```bash
     npm install
     ```

3. **Configurer les clés d’API**
   - Ouvrez le fichier de configuration (`.env`).
   - Renseignez le jeton du bot, l’ID de l’application et les clés d’API :
     ```env
     TOKEN=YOUR_DISCORD_BOT_TOKEN
     CLIENT_ID=YOUR_APPLICATION_ID
     WEATHER_API_KEY=WEATHER_API_KEY
     GEMINI_API_KEY=GEMINI_API_KEY
     NEWS_API_KEY=NEWS_API_KEY
     ```

4. **Lancer le bot**
   Déployez les commandes slash séparément lorsque vous devez les mettre à jour :
   ```bash
   npm run deploy
   ```
   Le démarrage du bot ne déploie pas les commandes :
   ```bash
   npm start
   ```
   
## 🛠️ Commandes disponibles

### 🔑 Administration
- [X] ban.js → Bannit un membre
- [X] clear.js → Supprime des messages du salon actuel
- [X] clearuser.js → Supprime des messages d’un membre
- [X] kick.js → Expulse un membre du serveur
- [X] mpall.js → Envoie un message privé à tous les membres
- [X] mute.js → Applique un timeout temporaire
- [X] unban.js → Débannit un utilisateur
- [X] unmute.js → Retire le timeout d’un membre

### 🤖 Intelligence artificielle
- [X] ask.js → Pose une question à Gemini
- [X] image.js → Génère une image à partir d’une description

### 🎶 Radio
- [X] radio.js → Lance le lecteur de radio

### 🎪 Divertissement
- [X] bobole.js → Envoie une image accompagnée d’une bobolerie

### 🧰 Utilitaires
- [X] banner.js → Affiche la bannière d’un utilisateur
- [X] fake.js → Envoie un message ou une image sous l’apparence d’un membre
- [X] meteo.js → Affiche la météo d’une ville
- [X] news.js → Affiche les actualités en français
- [X] ping.js → Affiche la latence du bot
- [X] pp.js → Affiche la photo de profil d’un utilisateur
- [X] selfdeco.js → Programme votre déconnexion du salon vocal
- [X] serverinfo.js → Affiche les informations du serveur
- [X] tts.js → Lit un texte dans un salon vocal
- [X] userinfo.js → Affiche les informations d’un utilisateur

---

## 📡 État du bot
![État du bot](https://discord.c99.nl/widget/theme-1/1246432025817256107.png)

---

