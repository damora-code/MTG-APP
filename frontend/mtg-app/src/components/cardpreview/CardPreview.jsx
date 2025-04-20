import React from 'react';
import './CardPreview.css';
import { extractCardData } from '../../utils/cardData';

const CardPreview = ({ card, position }) => {
  const { manaCost, typeLine, oracleText } = extractCardData(card);


  return (
    <div className="card-preview" style={position}>
      <p className="mana-cost">{manaCost}</p>
      <p className="type-line">{typeLine}</p>
      <p className="rules-text">{oracleText}</p>
    </div>
  );
};

export default CardPreview;
