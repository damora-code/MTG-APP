'use client';

import { useState, useCallback, useRef } from 'react';
import Image from 'next/image';
import CardProfile from '@/components/CardProfile';
import type { Card } from '@/lib/types';

function CardSkeleton() {
  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full aspect-[3/4] rounded-[4.75%/3.5%] overflow-hidden bg-gradient-to-r from-zinc-800 via-zinc-700 to-zinc-800 animate-pulse" style={{ animation: 'float 4s ease-in-out infinite' }}>
        {/* Shimmer sweep effect */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent" style={{ animation: 'shimmerSweep 2s ease-in-out infinite' }} />
        
        {/* Glow border */}
        <div className="absolute inset-0 rounded-[4.75%/3.5%] border border-blue-500/30" style={{ animation: 'glowPulse 3s ease-in-out infinite' }} />
      </div>
      <div className="mt-4 w-full text-center space-y-2">
        <div className="h-4 bg-zinc-800 rounded animate-pulse mx-auto w-3/4" />
        <div className="h-3 bg-zinc-800 rounded animate-pulse mx-auto w-1/2" />
      </div>

      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes shimmerSweep {
          0% { transform: translateX(-100%); opacity: 0; }
          50% { opacity: 1; }
          100% { transform: translateX(100%); opacity: 0; }
        }
        @keyframes glowPulse {
          0%, 100% { box-shadow: inset 0 0 10px rgba(59, 130, 246, 0.2); }
          50% { box-shadow: inset 0 0 20px rgba(59, 130, 246, 0.4); }
        }
      `}</style>
    </div>
  );
}

function CardDisplay({ card, onCardClick }: { card: Card; onCardClick: (card: Card) => void }) {
  const [isFlipped, setIsFlipped] = useState(false);

  const isDoubleFaced = card.card_faces && card.card_faces.length > 1;
  const frontImage = card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal;
  const backImage = card.card_faces?.[1]?.image_uris?.normal;

  return (
    <div className="flex flex-col items-center group cursor-pointer">
      <div
        className="relative w-full aspect-[3/4] transition-all duration-300 ease-out transform group-hover:scale-105 group-hover:shadow-[0_12px_32px_rgba(0,0,0,0.6)] rounded-[4.75%/3.5%] cursor-pointer"
        style={{ perspective: '1000px' }}
        onClick={() => isDoubleFaced ? setIsFlipped(f => !f) : onCardClick(card)}
      >
        {/* 3D flip wrapper */}
        <div
          className="relative w-full h-full transition-transform duration-500"
          style={{
            transformStyle: 'preserve-3d',
            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
          }}
        >
          {/* Front */}
          <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
            {frontImage ? (
              <Image src={frontImage} alt={card.name} fill
                className="rounded-[4.75%/3.5%] object-cover shadow-lg" unoptimized />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-zinc-800 rounded-[4.75%/3.5%] text-zinc-500 italic text-sm">
                No Image
              </div>
            )}
          </div>

          {/* Back */}
          {isDoubleFaced && backImage && (
            <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
              <Image src={backImage} alt={`${card.name} (back)`} fill
                className="rounded-[4.75%/3.5%] object-cover shadow-lg" unoptimized />
            </div>
          )}
        </div>

        {/* Hover action buttons */}
        <div className="absolute bottom-3 right-3 z-20 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          {/* Flip button — only for double faced */}
          {isDoubleFaced && (
            <button
              title="Flip card"
              onClick={(e) => { e.stopPropagation(); setIsFlipped(f => !f); }}
              className="bg-white/85 hover:bg-white p-1.5 rounded-full shadow-md transition-transform hover:scale-110"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                className="text-zinc-900">
                <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
            </button>
          )}

          {/* Profile button — always available */}
          <button
            title="View card details"
            onClick={(e) => { e.stopPropagation(); onCardClick(card); }}
            className="bg-white/85 hover:bg-white p-1.5 rounded-full shadow-md transition-transform hover:scale-110"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              className="text-zinc-900">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 16v-4" /><path d="M12 8h.01" />
            </svg>
          </button>
        </div>
      </div>

      {/* Card label */}
      <div className="mt-4 text-center w-full px-1">
        <h3 className="text-base font-semibold tracking-wide text-zinc-100 group-hover:text-orange-400 transition-colors duration-200 leading-tight">
          {card.name.includes('//') ? (
            <>
              <span>{card.name.split('//')[0].trim()}</span>
              <br />
              <span className="text-xs font-normal text-zinc-500">{card.name.split('//')[1].trim()}</span>
            </>
          ) : card.name}
        </h3>
        <p className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mt-1">
          {(isFlipped && card.card_faces?.[1]?.type_line) || card.card_faces?.[0]?.type_line || card.type_line}
        </p>
      </div>
    </div>
  );
}

// idle: nothing searched yet (or input cleared) | empty: search worked, zero cards
// aiError: couldn't turn the text into a query | searchError: card search failed
type SearchStatus = 'idle' | 'loading' | 'results' | 'empty' | 'aiError' | 'searchError';

// Reads a JSON body; a non-OK status or an `error` field counts as a failure
async function readJson(res: Response) {
  const data = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
  if (!res.ok || data?.error) return { ok: false as const, error: String(data?.error || `Request failed (${res.status})`) };
  return { ok: true as const, data };
}

export default function Home() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [cards, setCards] = useState<Card[]>([]);
  const [errorDetail, setErrorDetail] = useState('');
  // Why the AI says nothing can match (e.g. a color that doesn't exist)
  const [emptyReason, setEmptyReason] = useState('');
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  // Incremented per search and on clear, so a late response can't overwrite newer state
  const searchId = useRef(0);
  const loading = status === 'loading';

  const showError = (next: 'aiError' | 'searchError', detail: string) => {
    setCards([]);
    setErrorDetail(detail);
    setStatus(next);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      searchId.current++;
      setCards([]);
      setErrorDetail('');
      setEmptyReason('');
      setStatus('idle');
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = query.trim();
    if (!prompt) return;

    const id = ++searchId.current;
    setStatus('loading');
    setErrorDetail('');
    setEmptyReason('');

    let ai;
    try {
      ai = await readJson(await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      }));
    } catch {
      ai = { ok: false as const, error: 'Could not reach the server' };
    }
    if (id !== searchId.current) return;
    if (!ai.ok) return showError('aiError', ai.error);

    // The AI found nothing to search for: an empty result with its explanation
    if (!ai.data.query) {
      setCards([]);
      setEmptyReason(String(ai.data.noMatchReason || ''));
      setStatus('empty');
      return;
    }

    let found;
    try {
      found = await readJson(await fetch(`/api/cards?q=${encodeURIComponent(ai.data.query)}`));
    } catch {
      found = { ok: false as const, error: 'Could not reach the server' };
    }
    if (id !== searchId.current) return;
    if (!found.ok) return showError('searchError', found.error);

    const list: Card[] = Array.isArray(found.data) ? found.data : [];
    setCards(list);
    setStatus(list.length > 0 ? 'results' : 'empty');
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 font-sans selection:bg-orange-500/30">
      {/* Background radial glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-orange-950/20 rounded-full blur-[120px]" />
        <div className="absolute -bottom-[10%] -right-[10%] w-[50%] h-[50%] bg-blue-950/20 rounded-full blur-[120px]" />
      </div>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-16">
        <header className="mb-12 sm:mb-20 text-center">
          <h1 className="text-3xl sm:text-4xl md:text-6xl font-bold tracking-tighter mb-3 sm:mb-6 bg-gradient-to-b from-white to-zinc-500 bg-clip-text text-transparent italic" style={{ textShadow: '0 0 30px rgba(59, 130, 246, 0.4), 0 0 60px rgba(29, 78, 216, 0.2), 0 0 90px rgba(59, 130, 246, 0.15)', animation: 'arcanaGlow 3s ease-in-out infinite' }}>
            deepScry
          </h1>
        </header>

        <section className="mb-12 sm:mb-24">
          <form onSubmit={handleSearch} className="max-w-3xl mx-auto relative group px-2 sm:px-0">
            <div className="absolute -inset-1 bg-gradient-to-r from-orange-500 to-blue-600 rounded-2xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200" />
            <div className="relative">
              <input
                type="text"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="What do you seek?"
                className="w-full bg-black border border-zinc-800 rounded-xl py-3 sm:py-5 px-4 sm:px-8 text-sm sm:text-base md:text-xl focus:outline-none focus:border-zinc-700 transition-all duration-300"
              />
              <button
                type="submit"
                disabled={loading}
                className="absolute right-2 sm:right-3 top-2 sm:top-3 bottom-2 sm:bottom-3 bg-zinc-100 hover:bg-white disabled:bg-zinc-800 text-black font-bold px-4 sm:px-8 rounded-lg transition-all duration-200 flex items-center gap-2 text-sm sm:text-base"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                ) : (
                  'Scry'
                )}
              </button>
            </div>
          </form>
          {(status === 'aiError' || status === 'searchError') && (
            <div className="text-center mt-6">
              <p className="text-red-500 font-medium">
                {status === 'aiError'
                  ? "Couldn't interpret that search. Try rephrasing it."
                  : 'The card search failed. Try again or adjust your search.'}
              </p>
              {errorDetail && <p className="text-zinc-500 text-sm mt-1">{errorDetail}</p>}
            </div>
          )}
        </section>

        <section>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 sm:gap-8 lg:gap-10">
              {Array.from({ length: 10 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : status === 'results' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6 sm:gap-8 lg:gap-10">
              {cards.map((card) => (
                <CardDisplay
                  key={card.id}
                  card={card}
                  onCardClick={setSelectedCard}
                />
              ))}
            </div>
          ) : status === 'empty' && (
            <div className="text-center py-32">
              <div className="inline-block p-12 rounded-full bg-zinc-900/50 backdrop-blur-2xl border border-zinc-800/50 mb-8">
                <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-zinc-700 mx-auto">
                  <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
                </svg>
              </div>
              <p className="text-zinc-500 text-2xl font-light italic">The Multiverse remains silent. Try another incantation.</p>
              {emptyReason && <p className="text-zinc-400 text-base mt-4">{emptyReason}</p>}
            </div>
          )}
        </section>
      </main>


      {/* Card Profile Modal */}
      {selectedCard && (
        <CardProfile card={selectedCard} onClose={() => setSelectedCard(null)} />
      )}

      <style jsx global>{`
        @keyframes arcanaGlow {
          0%, 100% { text-shadow: 0 0 30px rgba(59, 130, 246, 0.4), 0 0 60px rgba(29, 78, 216, 0.2), 0 0 90px rgba(59, 130, 246, 0.15); }
          50% { text-shadow: 0 0 40px rgba(59, 130, 246, 0.5), 0 0 70px rgba(29, 78, 216, 0.3), 0 0 100px rgba(59, 130, 246, 0.2); }
        }
      `}</style>
    </div>
  );
}
