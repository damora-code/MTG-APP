import React from 'react';

const Card = ({ card }) => {
  const image =
    card.image_uris?.normal || card.card_faces?.[0]?.image_uris?.normal;

  return (
    <div style={{ textAlign: 'center' }}>
      <img
        src={image}
        alt={card.name}
        style={{ width: '223px' }}
      />
      <p>{card.name}</p>
    </div>
  );
};

export default Card;
