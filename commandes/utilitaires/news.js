const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const axios = require('axios');
const { logSafeError } = require('../../lib/logger');

const ARTICLES_PER_PAGE = 5;
const MAX_PAGES_LIMIT = 20;
const EMBED_COLOR = 0x8A2BE2;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('news')
        .setDescription('Affiche les gros titres récents en français, page par page (Max 20 pages).')
        .addIntegerOption(option =>
            option.setName('page')
                .setDescription('Le numéro de la page d\'articles à afficher (1 à 20 max).')
                .setRequired(false) 
                .setMinValue(1) 
                .setMaxValue(MAX_PAGES_LIMIT)
        ),

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        await interaction.editReply({ content: '⏳ Recherche des actualités en cours...' });

        const pageNumber = interaction.options.getInteger('page') || 1;
        const query = 'actualité';
        
        if (pageNumber > MAX_PAGES_LIMIT) {
             return interaction.editReply({ 
                content: `Désolé, la limite de recherche de NewsAPI est fixée à **${MAX_PAGES_LIMIT}** pages. Veuillez choisir un numéro de page inférieur.`
            });
        }
        
        try {
            const response = await axios.get('https://newsapi.org/v2/everything', {
                params: {
                    q: query,
                    language: 'fr',
                    sortBy: 'publishedAt',
                    pageSize: ARTICLES_PER_PAGE,
                    page: pageNumber,
                    apiKey: process.env.NEWS_API_KEY
                },
                timeout: 10000,
                maxContentLength: 2 * 1024 * 1024,
                maxBodyLength: 2 * 1024 * 1024
            });
            const news = response.data;
            const articles = news.articles;
            const totalArticles = Math.min(news.totalResults, ARTICLES_PER_PAGE * MAX_PAGES_LIMIT);
            const totalPages = Math.ceil(totalArticles / ARTICLES_PER_PAGE);

            if (news.status !== 'ok' || !articles || articles.length === 0) {
                const message = (pageNumber > totalPages && totalPages > 0) 
                    ? `Désolé, la page **${pageNumber}** n'existe pas. Il n'y a que **${totalPages}** pages de résultats (max. ${MAX_PAGES_LIMIT}).`
                    : "Désolé, l'API n'a trouvé aucun gros titre récent en français. Veuillez réessayer plus tard.";
                return interaction.editReply({ content: message });
            }

            const newsEmbed = new EmbedBuilder()
                .setColor(EMBED_COLOR)
                .setTitle(`🇫🇷 🌍 Les Gros Titres Récents (Page ${pageNumber} / ${totalPages} - Max ${MAX_PAGES_LIMIT})`) 
                .setURL('https://newsapi.org/') 
                .setThumbnail(interaction.client.user.displayAvatarURL())
                .setDescription(`Affichage de **${articles.length}** articles pour l'**Actualité en Français**.`)
                .setTimestamp()
                .setFooter({ text: `Requête par ${interaction.user.username} | Source: NewsAPI.org` });
            
            articles.forEach((article, index) => {
                const articleIndex = ((pageNumber - 1) * ARTICLES_PER_PAGE) + index + 1;
                const source = (article.source?.name || 'Source inconnue').slice(0, 100);
                const title = (article.title || 'Article sans titre').slice(0, 240);
                const description = (article.description || "Cliquez sur le lien pour lire la suite !").slice(0, 400);
                const articleUrl = typeof article.url === 'string' ? article.url.slice(0, 300) : 'https://newsapi.org/';
                
                newsEmbed.addFields(
                    {
                        name: `[#${articleIndex}] ${title}`,
                        value: `*Source : **${source}***\n${description}\n[Lire l'article complet ici](${articleUrl})`,
                        inline: false
                    }
                );
            });

            if (articles[0] && articles[0].urlToImage) {
                newsEmbed.setImage(articles[0].urlToImage);
            }
            
            await interaction.editReply({ content: '', embeds: [newsEmbed] });

        } catch (error) {
            logSafeError('News API request failed:', error);
            
            const messageErreur = 'Le service d’actualités est indisponible pour le moment. Veuillez réessayer plus tard.';

            await interaction.editReply({ content: messageErreur });
        }
    },
};