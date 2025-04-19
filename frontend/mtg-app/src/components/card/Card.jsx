import React, { useState } from "react";
import CardPreview from "../cardpreview/CardPreview";
import "./Card.css";

const Card = ({ card }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const isDoubleFaced = card.card_faces?.length === 2;

  const [showPreview, setShowPreview] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const frontImage =
    card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal;
  const backImage = isDoubleFaced
    ? card.card_faces[1].image_uris?.normal
    : null;

  const manaCost = card.mana_cost || card.card_faces?.[0]?.mana_cost;
  const typeLine = card.type_line || card.card_faces?.[0]?.type_line;
  const oracleText = card.oracle_text || card.card_faces?.[0]?.oracle_text;

  const handleClick = () => {
    if (isDoubleFaced) setIsFlipped(!isFlipped);
  };

  return (
    <div className="card-wrapper">
      <div
        className="card"
        onClick={handleClick}
        onMouseEnter={() => setShowPreview(true)}
        onMouseLeave={() => setShowPreview(false)}
        onMouseMove={(e) => {
          const offsetX = 20;
          const offsetY = 20;
          setMousePos({
            x: e.pageX + offsetX,
            y: e.pageY + offsetY,
          });
        }}
        
      >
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

      {/* ✅ Preview positioned outside flipable card */}
      {showPreview && (
        <CardPreview
          card={card}
          position={{ top: `${mousePos.y}px`, left: `${mousePos.x}px` }}
        />
      )}

      <p className="card-name">{card.name}</p>
    </div>
  );
};

export default Card;
