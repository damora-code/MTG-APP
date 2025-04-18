import React, { useState } from "react";
import "./Card.css";

const Card = ({ card }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const isDoubleFaced = card.card_faces?.length === 2;

  const frontImage =
    card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal;

  const backImage = isDoubleFaced
    ? card.card_faces[1].image_uris?.normal
    : null;

  const handleClick = () => {
    if (isDoubleFaced) setIsFlipped(!isFlipped);
  };

  return (
    <div className="card-wrapper">
      <div className="card" onClick={handleClick}>
        <div className={`card-inner ${isFlipped ? "flipped" : ""}`}>
          <div className="card-face front">
            <img src={frontImage} alt={card.name} />
          </div>
          {isDoubleFaced && (
            <div className="card-face back">
              <img src={backImage} alt={`${card.name} - back`} />
            </div>
          )}
        </div>

        {isDoubleFaced && (
          <img src="./cycle.png" alt="Flip icon" className="flip-icon" />
        )}
      </div>

      <p className="card-name">{card.name}</p>
    </div>
  );
};

export default Card;
