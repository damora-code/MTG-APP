import React, { useEffect } from "react";
import "./CardProfile.css";
import { extractCardData } from "../../utils/cardData";

const CardProfile = ({ card, onClose }) => {
  const { manaCost, frontImage, typeLine, oracleText } = extractCardData(card);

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

  return (
    <div className="card-profile-backdrop" onClick={onClose}>
      <div className="card-profile" onClick={(e) => e.stopPropagation()}>
        <button className="close-btn" onClick={onClose}>
          ×
        </button>

        <div className="card-profile-content">
          <div className="card-profile-left">
            <img src={frontImage} alt={card.name} className="card-img" />
            <div className="card-actions-placeholder">Coming soon...</div>
          </div>

          <div className="card-profile-right">
            <h2 className="card-name-title">{card.name}</h2>
            <p className="mana-cost">{manaCost}</p>
            <p className="type-line">{typeLine}</p>
            <p className="card-oracle-text">{oracleText}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
export default CardProfile;
