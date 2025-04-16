import React, { useEffect, useState } from 'react';
import { fetchCards } from './api/cards';

function App() {
  const [cards, setCards] = useState([]);
  const [query, setQuery] = useState();
  const [input, setInput] = useState();

  const handleSearch = async (e) => {
    e.preventDefault();
    setQuery(input);
  };

  useEffect(() => {
    fetchCards(query).then(setCards);
  }, [query]);

  return (
    <div style={{ padding: '1rem' }}>
      <h1>MTG APP</h1>

      <form onSubmit={handleSearch} style={{ marginBottom: '1rem' }}>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Search cards..."
          style={{ padding: '0.5rem', fontSize: '1rem', width: '300px' }}
        />
        <button type="submit" style={{ marginLeft: '0.5rem', padding: '0.5rem' }}>
          Search
        </button>
      </form>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        {cards.map(card => (
          <div key={card.id}>
            <img
              src={card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal}
              alt={card.name}
              style={{ width: '223px' }}
            />
            <p>{card.name}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
