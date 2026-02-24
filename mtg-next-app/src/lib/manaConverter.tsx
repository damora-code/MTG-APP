'use client';

import { useState, useEffect, useRef, JSX } from 'react';


let cachedSymbols: any[] | null = null;

export async function convertMana(manaCostString: string | undefined): Promise<JSX.Element[]> {
    if (!manaCostString) return [];

    if (!cachedSymbols) {
        const response = await fetch('https://api.scryfall.com/symbology');
        const data = await response.json();
        cachedSymbols = data.data;
    }

    const symbols = manaCostString.match(/{[^}]+}/g);
    if (!symbols) return [];

    return symbols.map((symbol, idx) => {
        const match = cachedSymbols!.find((s: any) => s.symbol === symbol);
        if (!match) return <span key={idx}>{symbol}</span>;
        return (
            <img
                key={idx}
                src={match.svg_uri}
                alt={match.english}
                className="mana-symbol"
                title={match.english}
            />
        );
    });
}

export function useManaSymbols(manaCost: string | undefined) {
    const [symbols, setSymbols] = useState<JSX.Element[]>([]);

    useEffect(() => {
        convertMana(manaCost).then(setSymbols);
    }, [manaCost]);

    return symbols;
}
