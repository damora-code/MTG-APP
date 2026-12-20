import type { Card } from './types';

export const extractCardData = (card: Card) => {
    const face = card.card_faces?.[0];

    return {
        frontImage: card.image_uris?.normal || face?.image_uris?.normal,
        backImage: card.card_faces?.[1]?.image_uris?.normal,
        manaCost: card.mana_cost || face?.mana_cost || '',
        typeLine: card.type_line || face?.type_line || '',
        oracleText: card.oracle_text || face?.oracle_text || '',
        rarity: card.rarity || '',
        setName: card.set_name || card.set || '',
        artist: card.artist || face?.artist || '',
        flavorText: card.flavor_text || face?.flavor_text || '',
    };
};

export const capitalizeFirstLetter = (str: string) =>
    str.charAt(0).toUpperCase() + str.slice(1);
