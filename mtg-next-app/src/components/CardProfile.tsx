'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { extractCardData, capitalizeFirstLetter } from '@/lib/cardData';
import { useManaSymbols, useOracleText } from '@/lib/manaConverter';
import type { Card } from '@/lib/types';

interface Printing {
    id: string;
    set: string;
    set_name: string;
    released_at: string;
    collector_number: string;
    rarity?: string;
    flavor_text?: string;
    artist?: string;
    oracle_text?: string;
    image_uris?: { normal: string };
    card_faces?: { image_uris?: { normal: string }; flavor_text?: string; artist?: string }[];
}

interface CardProfileProps {
    card: Card;
    onClose: () => void;
}

export default function CardProfile({ card, onClose }: CardProfileProps) {
    const [isFlipped, setIsFlipped] = useState(false);
    const [printings, setPrintings] = useState<Printing[]>([]);
    const [selectedPrinting, setSelectedPrinting] = useState<Printing | null>(null);
    const [loadingPrints, setLoadingPrints] = useState(true);

    const isDoubleFaced = card.card_faces && card.card_faces.length === 2;

    // Active face for text content (follows flip in profile)
    const currentFace =
        isFlipped && isDoubleFaced ? card.card_faces![1] : card.card_faces?.[0] || card;

    const { rarity, artist } = extractCardData(card);
    const manaCost = currentFace.mana_cost;
    const typeLine = currentFace.type_line;
    const oracleText = currentFace.oracle_text;

    // Flavor text and artist come from the selected printing (each print has unique flavor)
    const flavorText = selectedPrinting
        ? (selectedPrinting.flavor_text || selectedPrinting.card_faces?.[0]?.flavor_text)
        : currentFace.flavor_text;
    const displayArtist = selectedPrinting
        ? (selectedPrinting.artist || selectedPrinting.card_faces?.[0]?.artist || artist)
        : artist;
    const displaySetName = selectedPrinting?.set_name || extractCardData(card).setName;
    const displayRarity = selectedPrinting?.rarity || rarity;

    const manaSymbols = useManaSymbols(manaCost);
    const oracleTextElements = useOracleText(oracleText);

    // Resolve image to display (from selected printing or card default)
    const displayFrontImage = selectedPrinting
        ? (selectedPrinting.image_uris?.normal || selectedPrinting.card_faces?.[0]?.image_uris?.normal)
        : (card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal);

    const displayBackImage = selectedPrinting
        ? selectedPrinting.card_faces?.[1]?.image_uris?.normal
        : card.card_faces?.[1]?.image_uris?.normal;

    const displayImage = isFlipped && displayBackImage ? displayBackImage : displayFrontImage;

    // Fetch all printings when modal opens
    useEffect(() => {
        const baseName = card.name.includes('//') ? card.name.split('//')[0].trim() : card.name;
        const qParam = encodeURIComponent(`!"${baseName}"`);
        const url = `https://api.scryfall.com/cards/search?q=${qParam}&unique=prints&order=released&direction=desc`;

        fetch(url)
            .then(r => r.json())
            .then(data => {
                if (data.data) {
                    setPrintings(data.data);
                    const first = data.data.find((p: Printing) =>
                        p.image_uris?.normal || p.card_faces?.[0]?.image_uris?.normal
                    );
                    if (first) setSelectedPrinting(first);
                }
            })
            .catch(() => { })
            .finally(() => setLoadingPrints(false));
    }, [card.name]);

    // Lock body scroll
    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = 'auto'; };
    }, []);

    // Close on Escape
    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [onClose]);

    const handlePrintingChange = (id: string) => {
        const match = printings.find(p => p.id === id) || null;
        setSelectedPrinting(match);
        setIsFlipped(false); // reset flip when switching art
    };

    return (
        <div
            className="fixed inset-0 z-[999] flex items-center justify-center bg-black/70 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="relative bg-[#141414] text-white rounded-2xl p-8 w-[90vw] max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl"
                style={{ animation: 'profileIn 0.2s ease forwards' }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Close button */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-5 text-2xl text-zinc-400 hover:text-white transition-colors z-10 leading-none"
                    aria-label="Close"
                >
                    ×
                </button>

                <div className="flex flex-col md:flex-row gap-8 items-start">
                    {/* LEFT — Card image + art selector + actions */}
                    <div className="flex flex-col items-center md:w-72 shrink-0 gap-4">
                        {/* 3D flip container */}
                        <div className="relative w-full max-w-[260px] mx-auto" style={{ perspective: '1000px' }}>
                            <div
                                className="relative w-full transition-transform duration-500"
                                style={{
                                    transformStyle: 'preserve-3d',
                                    transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                                    aspectRatio: '3/4',
                                }}
                            >
                                {/* Front */}
                                <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                                    {displayFrontImage ? (
                                        <Image src={displayFrontImage} alt={card.name} fill
                                            className="rounded-xl object-cover" unoptimized />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-zinc-800 rounded-xl text-zinc-500 italic text-sm">
                                            No Image
                                        </div>
                                    )}
                                </div>
                                {/* Back */}
                                {isDoubleFaced && displayBackImage && (
                                    <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                                        <Image src={displayBackImage} alt={`${card.name} back`} fill
                                            className="rounded-xl object-cover" unoptimized />
                                    </div>
                                )}
                            </div>

                            {/* Flip icon */}
                            {isDoubleFaced && (
                                <button
                                    onClick={() => setIsFlipped(p => !p)}
                                    className="absolute bottom-3 right-3 bg-white/80 hover:bg-white p-1.5 rounded-full shadow-md transition-transform hover:scale-110 z-10"
                                    aria-label="Flip card"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24"
                                        fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                        className="text-zinc-900">
                                        <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                                        <path d="M21 3v5h-5" />
                                    </svg>
                                </button>
                            )}
                        </div>

                        {/* Art / Set selector */}
                        <div className="w-full max-w-[260px]">
                            <label className="text-xs text-zinc-500 uppercase tracking-widest font-semibold block mb-1.5">
                                Set Printing
                            </label>
                            {loadingPrints ? (
                                <div className="h-9 bg-zinc-800 animate-pulse rounded-lg" />
                            ) : (
                                <select
                                    value={selectedPrinting?.id || ''}
                                    onChange={(e) => handlePrintingChange(e.target.value)}
                                    className="w-full bg-zinc-900 border border-zinc-700 text-zinc-100 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-zinc-500 appearance-none cursor-pointer"
                                >
                                    {printings.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.set_name} ({p.set.toUpperCase()}) · #{p.collector_number} · {p.released_at.slice(0, 4)}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        {/* Action buttons */}
                        <div className="w-full max-w-[260px] flex flex-col gap-2">
                            <button className="action-btn">Add to Deck</button>
                            <button className="action-btn">Save as Proxy</button>
                            <button className="action-btn">Favorite</button>
                        </div>
                    </div>

                    {/* RIGHT — Card details */}
                    <div className="flex flex-col flex-1 min-w-0">
                        {/* Name */}
                        <h2 className="text-2xl font-bold leading-tight mb-1">
                            {card.name.includes('//') ? (
                                <>
                                    <span>{card.name.split('//')[0].trim()}</span>
                                    <br />
                                    <span className="text-lg font-medium text-zinc-400">{card.name.split('//')[1].trim()}</span>
                                </>
                            ) : card.name}
                        </h2>

                        {/* Rarity + Set */}
                        <p className="text-zinc-400 text-sm mb-3">
                            {capitalizeFirstLetter(displayRarity)} — {displaySetName}
                        </p>

                        {/* Mana row */}
                        <div className="flex flex-wrap gap-1 items-center mb-3">
                            {manaSymbols.map((sym, i) => (
                                <span key={i} className="inline-flex w-5 h-5 shrink-0">{sym}</span>
                            ))}
                        </div>

                        {/* Type line */}
                        <p className="italic text-zinc-400 border-b border-zinc-700 pb-2 mb-3 text-sm">
                            {typeLine}
                        </p>

                        {/* Oracle text */}
                        <p className="text-zinc-200 whitespace-pre-line leading-relaxed mb-4 text-sm">
                            {oracleTextElements}
                        </p>

                        {/* Flavor text — per printing */}
                        {flavorText && (
                            <p className="italic text-zinc-500 text-sm border-t border-zinc-800 pt-3 mb-3">
                                "{flavorText}"
                            </p>
                        )}

                        {/* Artist */}
                        <p className="text-zinc-600 text-xs mt-auto pt-4">Art by {displayArtist}</p>
                    </div>
                </div>
            </div>

            <style jsx global>{`
        @keyframes profileIn {
          from { opacity: 0; transform: scale(0.95) translateY(8px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
        .action-btn {
          width: 100%;
          padding: 0.6rem 1rem;
          border-radius: 10px;
          border: 1px solid #333;
          background: #1f1f1f;
          color: #e4e4e7;
          font-size: 0.875rem;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
          text-align: center;
        }
        .action-btn:hover {
          background: #2a2a2a;
          border-color: #555;
          transform: scale(1.03);
        }
        select option { background: #1a1a1a; }
      `}</style>
        </div>
    );
}
