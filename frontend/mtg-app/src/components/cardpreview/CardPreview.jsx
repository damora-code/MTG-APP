import React from 'react';
import './CardPreview.css';

const CardPreview = ({ card, position }) => {
  const manaCost = card.mana_cost || card.card_faces?.[0]?.mana_cost;
  const typeLine = card.type_line || card.card_faces?.[0]?.type_line;
  const oracleText = card.oracle_text || card.card_faces?.[0]?.oracle_text;

  return (
    <div className="card-preview" style={position}>
      <p className="mana-cost">{manaCost}</p>
      <p className="type-line">{typeLine}</p>
      <p className="rules-text">{oracleText}</p>
    </div>
  );
};

export default CardPreview;
