import React from "react";
import Card from "../card/Card";

const CardList = ({ cards, showNoResults }) => {
  if (showNoResults) {
    return <p>No cards found for that search.</p>;
  }

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
      {cards.map((card) => (
        <Card key={card.id} card={card} />
      ))}
    </div>
  );
};


export default CardList;
