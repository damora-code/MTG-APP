import React from "react";
import Card from "../card/Card";
import "./CardList.css";

const CardList = ({ cards, showNoResults }) => {
  
  // checks if cards array is empty and returns error if yes
  if (showNoResults) {
    return <p>No cards found for that search.</p>;
  }

  return (
    <div className="card-list">
      {cards.map((card) => (
        <Card key={card.id} card={card} />
      ))}
    </div>
  );
};


export default CardList;
