import React, { useEffect, useRef, useState } from "react";
import { getSpeechErrorMessage, parseSpokenNumber } from "../utils/voiceInput";

const getSpeechRecognition = () => {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
};

const VoiceInputButton = ({ onTranscript, numeric = false, fieldName, language = "ta-IN" }) => {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const SpeechRecognition = getSpeechRecognition();

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    }
  }, []);

  const stopListening = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
  };

  const startListening = () => {
    if (!SpeechRecognition) return;

    setError("");
    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (!transcript) {
        setError("No speech was detected. Tap Speak and try again.");
        return;
      }

      if (numeric) {
        const number = parseSpokenNumber(transcript);
        if (number === null) {
          setError("Could not recognize a number. Try saying digits or a Tamil number.");
          return;
        }
        onTranscript(number);
      } else {
        onTranscript(transcript);
      }
    };
    recognition.onerror = (event) => {
      setError(getSpeechErrorMessage(event.error));
      setListening(false);
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    try {
      recognition.start();
    } catch (startError) {
      recognitionRef.current = null;
      setListening(false);
      setError(startError.message || "Could not start voice input.");
    }
  };

  return (
    <div className="voice-input-control">
      <button
        type="button"
        className="voice-input-button"
        onClick={listening ? stopListening : startListening}
        disabled={!SpeechRecognition}
        aria-label={`${listening ? "Stop" : "Speak"} to fill ${fieldName}`}
      >
        {listening ? "Listening… Stop" : "🎙 Speak"}
      </button>
      {!SpeechRecognition && <span className="voice-input-message">Voice input is not supported in this browser.</span>}
      {error && <span className="voice-input-message" role="alert">{error}</span>}
    </div>
  );
};

export default VoiceInputButton;
