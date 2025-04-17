import React, { useState, useEffect } from "react";
import SearchBar from "../components/searchbar/SearchBar";
import CardList from "../components/cardlist/CardList";
import { fetchCards } from "../api/cards";

const Home = () => {
  const [cards, setCards] = useState([]);
  const [query, setQuery] = useState("");
  const [input, setInput] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [showNoResults, setShowNoResults] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    setHasSearched(true);
    setQuery(input);
    setInput("");
  };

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
      <CardList cards={cards} showNoResults={showNoResults} />
    </div>
  );
};

export default Home;
