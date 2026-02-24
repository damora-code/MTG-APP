'use client';

import { useManaSymbols } from '@/lib/manaConverter';
import { extractCardData } from '@/lib/cardData';
import type { Card } from '@/lib/types';

interface CardPreviewProps {
    card: Card;
    position: { top: string; left: string };
}

export default function CardPreview({ card, position }: CardPreviewProps) {
    const { manaCost, typeLine, oracleText } = extractCardData(card);
    const manaSymbols = useManaSymbols(manaCost);

    return (
        <div
            className="card-preview"
            style={{ position: 'fixed', ...position }}
        >
            <div className="mana-wrapper">{manaSymbols}</div>
            <p className="type-line">{typeLine}</p>
            <p className="rules-text">{oracleText}</p>

            <style jsx>{`
        .card-preview {
          z-index: 9999;
          background: rgba(20, 20, 20, 0.95);
          color: white;
          padding: 14px 16px;
          border-radius: 10px;
          max-width: 260px;
          box-shadow: 0 6px 24px rgba(0, 0, 0, 0.7);
          font-size: 0.78rem;
          line-height: 1.4;
          pointer-events: none;
          backdrop-filter: blur(8px);
          border: 1px solid rgba(255,255,255,0.08);
          animation: previewFadeIn 0.15s ease forwards;
        }
        @keyframes previewFadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .mana-wrapper {
          display: flex;
          justify-content: flex-end;
          gap: 0.2rem;
          margin-bottom: 0.4rem;
        }
        .mana-wrapper :global(.mana-symbol) {
          width: 16px;
          height: 16px;
        }
        .type-line {
          font-style: italic;
          color: #aaa;
          border-bottom: 1px solid #444;
          padding-bottom: 4px;
          margin-bottom: 6px;
        }
        .rules-text {
          white-space: pre-wrap;
          overflow-wrap: break-word;
          color: #f1f1f1;
        }
      `}</style>
        </div>
    );
}
