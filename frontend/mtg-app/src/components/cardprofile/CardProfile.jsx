import React, { useState, useEffect } from "react";
import "./CardProfile.css";
import { extractCardData } from "../../utils/cardData";
import { capitalizeFirstLetter } from "../../utils/stringUtils";
import { convertMana } from "../../utils/manaConverter";

const CardProfile = ({ card, onClose }) => {
  // get card data from the card object
  const {
    manaCost,
    frontImage,
    typeLine,
    oracleText,
    rarity,
    setName,
    artist,
    flavorText,
  } = extractCardData(card);

  // set state for mana conversion
  const [manaSymbols, setManaSymbols] = useState(['']);

  // scroll lock when profile open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  // escape key to close profile
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  // close profile when clicking outside of it
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, []);

  // convert mana cost to symbols
  useEffect(() => {
    convertMana(manaCost, setManaSymbols);
  }, [manaCost]);

  return (
    <div className="card-profile-backdrop" onClick={onClose}>
      <div className="card-profile" onClick={(e) => e.stopPropagation()}>
        <button className="close-btn" onClick={onClose}>
          ×
        </button>

        <div className="card-profile-content">
          <div className="card-profile-left">
            <img src={frontImage} alt={card.name} className="card-img" />
            <p className="card-actions-placeholder">Coming soon...</p>
            <li className="artist-text">Add to proxy list</li>
            <li className="artist-text">Add to wishlist</li>
            <li className="artist-text">Add to collection</li>

            {/* Features to add */}
            {/* <button className="action-btn">Add to proxy list</button>
            <button className="action-btn">Add to collection</button>
            <button className="action-btn">Add to wishlist</button> */}
          </div>

          <div className="card-profile-right">
            {/* handle both names for double-faced cards */}
            {card.name.includes("//") ? (
              <h2 className="card-name-title">
                {card.name.split("//")[0].trim()}
                <br />
                <span className="card-profile-name-secondary">
                  {card.name.split("//")[1].trim()}
                </span>
              </h2>
            ) : (
              <h2 className="card-name-title">{card.name}</h2>
            )}

            <p className="card-meta">
              {capitalizeFirstLetter(rarity)} — {setName}
            </p>
            <div className="mana-cost">{manaSymbols}</div>
            <p className="type-line">{typeLine}</p>
            <p className="card-oracle-text">{oracleText}</p>

            {flavorText && <p className="flavor-text">"{flavorText}"</p>}
            <p className="artist-text">Art by {artist}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
export default CardProfile;
