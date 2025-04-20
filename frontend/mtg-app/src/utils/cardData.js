// this file is a utility functions to extract card data from the Scryfall API response
// to reduce repetition in the code

export const extractCardData = (card) => ({
    frontImage: card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal,
    backImage: card.card_faces?.[1]?.image_uris?.normal,
    manaCost: card.mana_cost || card.card_faces?.[0]?.mana_cost,
    typeLine: card.type_line || card.card_faces?.[0]?.type_line,
    oracleText: card.oracle_text || card.card_faces?.[0]?.oracle_text,
  });
  