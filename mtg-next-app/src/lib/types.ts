export interface CardFace {
    name: string;
    mana_cost?: string;
    type_line?: string;
    oracle_text?: string;
    flavor_text?: string;
    artist?: string;
    image_uris?: {
        small: string;
        normal: string;
        large: string;
        art_crop: string;
    };
}

export interface Card {
    id: string;
    name: string;
    mana_cost?: string;
    type_line?: string;
    oracle_text?: string;
    flavor_text?: string;
    rarity?: string;
    set?: string;
    set_name?: string;
    artist?: string;
    image_uris?: {
        small: string;
        normal: string;
        large: string;
        art_crop: string;
    };
    card_faces?: CardFace[];
}
