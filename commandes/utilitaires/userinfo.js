const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require('discord.js');

const EMBED_FIELD_LIMIT = 1024;
const EMBED_FIELD_COUNT_LIMIT = 25;
const EMBED_TEXT_LIMIT = 6000;

function getEmbedTextLength(embed) {
    const data = embed.toJSON();
    return (data.title?.length || 0)
        + (data.description?.length || 0)
        + (data.footer?.text?.length || 0)
        + (data.author?.name?.length || 0)
        + (data.fields || []).reduce((total, field) => total + field.name.length + field.value.length, 0);
}

function createRoleFields(roles, roleCount) {
    if (roles.length === 0) {
        return [{ name: `🎭 Rôles (${roleCount})`, value: 'Aucun rôle', inline: false }];
    }

    const chunks = [];
    let chunk = [];
    let chunkLength = 0;

    for (const role of roles) {
        const nextLength = chunkLength + (chunk.length > 0 ? 1 : 0) + role.length;
        if (nextLength > EMBED_FIELD_LIMIT) {
            chunks.push(chunk);
            chunk = [];
            chunkLength = 0;
        }

        chunkLength += (chunk.length > 0 ? 1 : 0) + role.length;
        chunk.push(role);
    }
    chunks.push(chunk);

    return chunks.map((roleChunk, index) => ({
        name: index === 0 ? `🎭 Rôles (${roleCount})` : '🎭 Rôles (suite)',
        value: roleChunk.join('\n'),
        inline: false
    }));
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('userinfo')
        .setDescription('Affiche des informations sur un utilisateur.')
        .addUserOption(option =>
            option.setName('utilisateur')
                .setDescription('L’utilisateur dont vous voulez consulter les informations.')
                .setRequired(false)),
    async execute(interaction) {
        const user = interaction.options.getUser('utilisateur') || interaction.user;
        const member = interaction.guild?.members.cache.get(user.id);

        const createdAt = `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`;

        const embed = new EmbedBuilder()
            .setColor('#2E86C1')
            .setTitle(`👤 Informations sur ${user.username}`)
            .setThumbnail(user.displayAvatarURL({ dynamic: true }))
            .addFields(
                { name: '✨ Nom d\'utilisateur', value: user.username, inline: true },
                { name: '🆔 ID', value: user.id, inline: true },
                { name: '📅 Compte créé le', value: createdAt, inline: false },
            )
            .setTimestamp()
            .setFooter({ text: 'Informations sur l’utilisateur', iconURL: interaction.client.user.displayAvatarURL() });

        if (member) {
            const joinedAt = `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>`;
            const roles = member.roles.cache.filter(role => role.name !== '@everyone').map(role => role.toString());
            const roleCount = member.roles.cache.size - 1;
            const boostValue = member.premiumSince
                ? `✨ Boost depuis le <t:${Math.floor(member.premiumSinceTimestamp / 1000)}:F>`
                : '❌';
            const boostField = { name: '💎 Statut de boost', value: boostValue, inline: false };

            embed.addFields({ name: '📥 Serveur rejoint le', value: joinedAt, inline: false });

            let roleFields = createRoleFields(roles, roleCount);
            const roleTextLength = roleFields.reduce(
                (total, field) => total + field.name.length + field.value.length,
                0
            );
            const requiredFieldCount = embed.toJSON().fields.length + roleFields.length + 1;
            const requiredTextLength = getEmbedTextLength(embed)
                + roleTextLength
                + boostField.name.length
                + boostField.value.length;
            const rolesFitInEmbed = roleFields.every(field => field.value.length <= EMBED_FIELD_LIMIT)
                && requiredFieldCount <= EMBED_FIELD_COUNT_LIMIT
                && requiredTextLength <= EMBED_TEXT_LIMIT;
            const files = [];

            if (!rolesFitInEmbed && roles.length > 0) {
                roleFields = [{
                    name: `🎭 Rôles (${roleCount})`,
                    value: 'Liste complète jointe dans roles.txt.',
                    inline: false
                }];
                files.push(new AttachmentBuilder(Buffer.from(roles.join('\n'), 'utf8'), { name: 'roles.txt' }));
            }

            embed.addFields(...roleFields, boostField);
            await interaction.reply(files.length > 0 ? { embeds: [embed], files } : { embeds: [embed] });
            return;
        }

        await interaction.reply({ embeds: [embed] });
    },
};