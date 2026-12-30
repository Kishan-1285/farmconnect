import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import "../styles/dashboard.css";
import VoiceInputButton from "../components/VoiceInputButton";
import { getSpeechErrorMessage, parseSpokenNumber } from "../utils/voiceInput";

const AddCrop = () => {
  const navigate = useNavigate();
  const [cropName, setCropName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [image, setImage] = useState(""); // This will hold the Base64 string

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState("ta-IN");

  const recognitionRef = useRef(null);
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const isSpeechSupported = typeof SpeechRecognition !== "undefined";

  // This function converts the image to Base64
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result); // The Base64 string
      };
      reader.readAsDataURL(file);
    }
  };

  const buildFallbackImageUrl = (name) => {
    const query = encodeURIComponent((name || "fresh vegetables").trim());
    return `https://source.unsplash.com/featured/?${query}`;
  };

  const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const parseVoiceInput = (transcript) => {
    const lower = transcript.toLowerCase();
    const numbers = lower.replace(/,/g, "").match(/\d+(?:\.\d+)?/g) || [];

    const priceKeywords = ["price", "rupees", "rs", "₹", "விலை", "ரூபாய்", "ரூ"];
    const quantityKeywords = ["quantity", "qty", "kg", "kgs", "kilogram", "kilo", "அளவு", "கிலோ", "கிலோகிராம்", "கி.கி"];
    const descKeywords = ["description", "about", "details", "விவரம்", "விளக்கம்", "பற்றி"];
    const allKeywords = [...priceKeywords, ...quantityKeywords, ...descKeywords];

    const priceRegex = new RegExp(`(?:${priceKeywords.map(escapeRegex).join("|")})\\s*([\\d.]+)`, "i");
    const qtyRegex = new RegExp(`(?:${quantityKeywords.map(escapeRegex).join("|")})\\s*([\\d.]+)`, "i");

    const priceMatch = lower.match(priceRegex);
    const qtyMatch = lower.match(qtyRegex);

    let priceValue = priceMatch?.[1] || numbers[0];
    let quantityValue = qtyMatch?.[1] || numbers[1];

    const extractAfterKeyword = (keywords) => {
      const keywordRegex = new RegExp(`(?:${keywords.map(escapeRegex).join("|")})\\s*`, "i");
      const match = transcript.match(keywordRegex);
      if (!match) return "";
      const after = transcript.slice(match.index + match[0].length);
      const stopRegex = new RegExp(`(?:${allKeywords.map(escapeRegex).join("|")})`, "i");
      const stopIndex = after.search(stopRegex);
      return stopIndex >= 0 ? after.slice(0, stopIndex) : after;
    };

    if (!priceValue) {
      const priceText = extractAfterKeyword(priceKeywords);
      const spokenPrice = parseSpokenNumber(priceText);
      if (spokenPrice !== null) priceValue = spokenPrice;
    }

    if (!quantityValue) {
      const quantityText = extractAfterKeyword(quantityKeywords);
      const spokenQuantity = parseSpokenNumber(quantityText);
      if (spokenQuantity !== null) quantityValue = spokenQuantity;
    }

    if (priceValue) setPrice(priceValue);
    if (quantityValue) setQuantity(quantityValue);

    const descRegex = new RegExp(`(?:${descKeywords.map(escapeRegex).join("|")})\\s*(.*)$`, "i");
    const descMatch = transcript.match(descRegex);
    if (descMatch && descMatch[1]) {
      setDescription(descMatch[1].trim());
    }

    let namePart = transcript;
    const keywordRegex = new RegExp(`(?:${allKeywords.map(escapeRegex).join("|")})`, "i");
    const keywordIndex = lower.search(keywordRegex);
    const numberIndex = lower.search(/\d/);
    let cutIndex = -1;
    if (keywordIndex >= 0) cutIndex = keywordIndex;
    if (numberIndex >= 0 && (cutIndex === -1 || numberIndex < cutIndex)) cutIndex = numberIndex;
    if (cutIndex > 0) {
      namePart = transcript.slice(0, cutIndex);
    }
    namePart = namePart.replace(/[:-]/g, " ").trim();
    if (namePart) {
      setCropName(namePart);
    }
  };

  const startVoiceInput = () => {
    if (!isSpeechSupported) {
      setSpeechError("Voice input is not supported in this browser.");
      return;
    }

    setSpeechError("");
    setVoiceStatus("");

    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setVoiceStatus(`Heard: "${transcript}"`);
        parseVoiceInput(transcript);
      }
    };

    recognition.onerror = (event) => {
      setSpeechError(getSpeechErrorMessage(event.error));
    };

    recognition.onend = () => {
      setIsVoiceActive(false);
    };

    recognitionRef.current = recognition;
    setIsVoiceActive(true);
    try {
      recognition.start();
    } catch (startError) {
      recognitionRef.current = null;
      setIsVoiceActive(false);
      setSpeechError(startError.message || "Could not start voice input.");
    }
  };

  const stopVoiceInput = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsVoiceActive(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!cropName || !price || !quantity) {
      setError("Please fill crop name, price, and quantity.");
      return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem("farmerToken");

      if (!token) {
        setError("You are not logged in as a farmer. Please login again.");
        setLoading(false);
        navigate("/login"); // Send to login
        return;
      }
      // ===================================================================

      const imageToUse = image || buildFallbackImageUrl(cropName);
      const descriptionToUse =
        description || `Fresh ${cropName} from local farms.`;

      // Create the data object for the API
      const newCropData = {
        cropName: cropName,
        description: descriptionToUse,
        price: price,
        quantity: quantity,
        image: imageToUse, // Base64 or fallback URL
        category: "Other",
        location: "Farm Location",
      };

      // Send the POST request with the token in the headers
      await api.post("/crops", newCropData, {
        headers: {
          Authorization: `Bearer ${token}`, // This proves you are a logged-in farmer
        },
      });

      setLoading(false);
      alert("Crop added successfully! It is now live and visible to consumers.");
      navigate("/my-crops");
    } catch (err) {
      setLoading(false);
      // This will show "Only farmers can add crops" if the token is wrong
      setError(err.response?.data?.message || "Failed to add crop. Please try again.");
    }
  };

  return (
    <div className="dashboard-container">
      <h2>Add New Crop</h2>

      {error && <p style={{ color: "red", textAlign: "center" }}>{error}</p>}
      {speechError && <p style={{ color: "red", textAlign: "center" }}>{speechError}</p>}
      {voiceStatus && <p style={{ textAlign: "center" }}>{voiceStatus}</p>}

      <form className="add-crop-form" onSubmit={handleSubmit}>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "10px" }}>
          <button
            type="button"
            onClick={isVoiceActive ? stopVoiceInput : startVoiceInput}
            disabled={!isSpeechSupported}
            style={{ padding: "8px 12px" }}
          >
            {isVoiceActive ? "Stop Voice Input" : "Voice Input"}
          </button>
          <span style={{ fontSize: "0.9rem", color: "#555" }}>
            {voiceLanguage === "ta-IN"
              ? 'தமிழில் பேசுங்கள்: "தக்காளி விலை ஐம்பது அளவு நூறு விவரம் புதியது"'
              : 'Speak in English: "Tomato price fifty quantity one hundred description fresh produce"'}
          </span>
        </div>
        <div className="voice-language-control">
          <label htmlFor="add-crop-voice-language">Voice language</label>
          <select
            id="add-crop-voice-language"
            value={voiceLanguage}
            onChange={(e) => setVoiceLanguage(e.target.value)}
          >
            <option value="ta-IN">Tamil</option>
            <option value="en-IN">English (India)</option>
          </select>
        </div>

        <div className="crop-field-label">
          <label htmlFor="crop-name">Crop Name <span className="required">*</span></label>
          <VoiceInputButton fieldName="crop name" language={voiceLanguage} onTranscript={setCropName} />
        </div>
        <input
          id="crop-name"
          type="text"
          value={cropName}
          onChange={(e) => setCropName(e.target.value)}
          placeholder="Enter crop name"
        />

        <div className="crop-field-label">
          <label htmlFor="crop-description">Description (optional)</label>
          <VoiceInputButton fieldName="description" language={voiceLanguage} onTranscript={setDescription} />
        </div>
        <textarea
          id="crop-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Enter description"
        ></textarea>

        <div className="crop-field-label">
          <label htmlFor="crop-price">Price per kg (₹) <span className="required">*</span></label>
          <VoiceInputButton fieldName="price" language={voiceLanguage} numeric onTranscript={setPrice} />
        </div>
        <input
          id="crop-price"
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Enter price (e.g., 40)"
        />

        <div className="crop-field-label">
          <label htmlFor="crop-quantity">Quantity (kg) <span className="required">*</span></label>
          <VoiceInputButton fieldName="quantity" language={voiceLanguage} numeric onTranscript={setQuantity} />
        </div>
        <input
          id="crop-quantity"
          type="number"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Enter quantity (e.g., 500)"
        />

        <label>Upload Image (optional)</label>
        <input type="file" accept="image/*" onChange={handleImageUpload} />

        {image && (
          <div className="preview">
            <p>Preview:</p>
            <img src={image} alt="Crop Preview" className="preview-image" />
          </div>
        )}

        <button type="submit" className="btn-submit" disabled={loading}>
          {loading ? "Submitting..." : "Add Crop"}
        </button>
      </form>
    </div>
  );
};

export default AddCrop;
