import React, { useState, useEffect } from "react";
import SearchBar from "../components/searchbar/SearchBar";
import CardList from "../components/cardlist/CardList";
import { fetchCards } from "../api/cards";
import CardProfile from "../components/cardprofile/CardProfile";

const Home = () => {
  // states to manage cards, search query, input
  const [cards, setCards] = useState([]);
  const [query, setQuery] = useState("");
  const [input, setInput] = useState("");
  // state to manage search status and no results message
  const [hasSearched, setHasSearched] = useState(false);
  const [showNoResults, setShowNoResults] = useState(false);
  // state to manage selected card
  const [selectedCard, setSelectedCard] = useState(null);

  // function to handle search input and set the query
  const handleSearch = (e) => {
    e.preventDefault();
    setHasSearched(true);
    setQuery(input);
    setInput("");
  };

  // effect to fetch cards from query
  useEffect(() => {
    if (query.trim()) {
      setShowNoResults(false); // reset before search
      fetchCards(query).then((results) => {
        setCards(results);
        if (results.length === 0 && hasSearched) {
          setTimeout(() => setShowNoResults(true), 100);
        }
      });
    } else {
      setCards([]);
      setShowNoResults(false);
    }
  }, [query, hasSearched]);

  return (
    <div>
      <SearchBar input={input} setInput={setInput} onSearch={handleSearch} />
      <CardList
        cards={cards}
        showNoResults={showNoResults}
        onCardClick={setSelectedCard}
      />
      {selectedCard && (
        <CardProfile
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
        />
      )}
    </div>
  );
};

export default Home;
