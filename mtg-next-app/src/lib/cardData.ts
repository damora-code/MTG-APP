import type { Card } from './types';

export const extractCardData = (card: Card) => {
    const face = Array.isArray(card.card_faces) ? card.card_faces[0] : {};

    return {
        frontImage: card.image_uris?.normal || (face as any)?.image_uris?.normal,
        backImage: card.card_faces?.[1]?.image_uris?.normal,
        manaCost: card.mana_cost || (face as any)?.mana_cost || '',
        typeLine: card.type_line || (face as any)?.type_line || '',
        oracleText: card.oracle_text || (face as any)?.oracle_text || '',
        rarity: card.rarity || '',
        setName: card.set_name || card.set || '',
        artist: card.artist || (face as any)?.artist || '',
        flavorText: card.flavor_text || (face as any)?.flavor_text || '',
    };
};

export const capitalizeFirstLetter = (str: string) =>
    str.charAt(0).toUpperCase() + str.slice(1);
