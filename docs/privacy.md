# Politique de confidentialité de BOBOLE-BOT

## Données collectées
BOBOLE-BOT peut collecter :
- Identifiant Discord de l'utilisateur
- Identifiant du serveur
- Les options et pièces jointes transmises aux commandes utilisées
- Les informations de serveur et de membre nécessaires aux commandes

Les commandes slash et les messages privés sont traités par Discord. Selon la commande, des données peuvent aussi être transmises aux services tiers suivants :
- Google Gemini reçoit les questions et les pièces jointes envoyées à `/ia`.
- Pollinations reçoit la description saisie à `/image`.
- Google reçoit le texte de `/tts` pour générer la voix.
- OpenWeather reçoit la ville recherchée par `/meteo`.
- NewsAPI reçoit la requête de recherche de `/news`.
- Les stations radio sélectionnées reçoivent la connexion audio du bot.

Ces services appliquent leurs propres politiques de confidentialité et règles de conservation. Ne transmettez pas d'informations sensibles dans ces commandes.

## Conservation
Le bot ne maintient pas de base de données applicative. Les temporisations de `/selfdeco` et les sessions vocales restent en mémoire pendant l'exécution du bot. Les journaux d'exploitation peuvent conserver des événements techniques; ils ne doivent pas contenir de clés API ni le contenu des requêtes.

## Sécurité
Des mesures sont mises en place pour protéger les données collectées.

## Modifications
Cette politique peut être mise à jour ; les utilisateurs seront informés via le dépôt GitHub.

## Contact
Pour toute question sur la politique de confidentialité, utiliser ce discord : **soso5_** .

