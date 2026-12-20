'use client';

import { useState, useEffect, type JSX } from 'react';
import Image from 'next/image';


interface ManaSymbol {
    symbol: string;
    svg_uri: string | null;
    english: string;
}

let cachedSymbols: ManaSymbol[] | null = null;

// Fetch and cache mana symbols from Scryfall API, then convert mana cost string to JSX elements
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
        const match = cachedSymbols?.find(s => s.symbol === symbol);
        if (!match?.svg_uri) return <span key={idx}>{symbol}</span>;
        return (
            <Image unoptimized width={20} height={20}
                key={idx}
                src={match.svg_uri}
                alt={match.english}
                className="mana-symbol"
                title={match.english}
            />
        );
    });
}

// Same as convertMana but for oracle text, which can contain both symbols and regular text. We split the string and convert symbols while keeping the text intact.
export async function convertOracleText(oracleText: string | undefined): Promise<(string | JSX.Element)[]> {
    if (!oracleText) return [];

    if (!cachedSymbols) {
        const response = await fetch('https://api.scryfall.com/symbology');
        const data = await response.json();
        cachedSymbols = data.data;
    }

    const parts: (string | JSX.Element)[] = [];
    const regex = /{[^}]+}/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(oracleText)) !== null) {
        // Add text before the symbol
        if (match.index > lastIndex) {
            parts.push(oracleText.substring(lastIndex, match.index));
        }

        // Add the symbol
        const symbol = match[0];
        const symbolMatch = cachedSymbols?.find(s => s.symbol === symbol);
        if (symbolMatch?.svg_uri) {
            parts.push(
                <Image unoptimized width={16} height={16}
                    key={`symbol-${lastIndex}`}
                    src={symbolMatch.svg_uri}
                    alt={symbolMatch.english}
                    className="inline-block h-4 w-4 mx-0.5"
                    title={symbolMatch.english}
                />
            );
        } else {
            parts.push(symbol);
        }

        lastIndex = regex.lastIndex;
    }

    // Add remaining text
    if (lastIndex < oracleText.length) {
        parts.push(oracleText.substring(lastIndex));
    }

    return parts;
}

export function useManaSymbols(manaCost: string | undefined) {
    const [symbols, setSymbols] = useState<JSX.Element[]>([]);

    useEffect(() => {
        convertMana(manaCost).then(setSymbols);
    }, [manaCost]);

    return symbols;
}

export function useOracleText(oracleText: string | undefined) {
    const [text, setText] = useState<(string | JSX.Element)[]>([]);

    useEffect(() => {
        convertOracleText(oracleText).then(setText);
    }, [oracleText]);

    return text;
}
