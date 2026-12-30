const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const parseTamilNumber = (text) => {
  if (!text) return null;

  const unitsMap = {
    "பூஜ்யம்": 0,
    "சூனியம்": 0,
    "ஒரு": 1,
    "ஒன்று": 1,
    "இரண்டு": 2,
    "மூன்று": 3,
    "நான்கு": 4,
    "ஐந்து": 5,
    "ஆறு": 6,
    "ஏழு": 7,
    "எட்டு": 8,
    "ஒன்பது": 9,
  };
  const teensMap = {
    "பத்து": 10,
    "பதினொன்று": 11,
    "பன்னிரண்டு": 12,
    "பதிமூன்று": 13,
    "பதினான்கு": 14,
    "பதினைந்து": 15,
    "பதினாறு": 16,
    "பதினேழு": 17,
    "பதினெட்டு": 18,
    "பத்தொன்பது": 19,
  };
  const tensMap = {
    "இருபது": 20,
    "முப்பது": 30,
    "நாற்பது": 40,
    "ஐம்பது": 50,
    "அறுபது": 60,
    "எழுபது": 70,
    "எண்பது": 80,
    "தொண்ணூறு": 90,
  };
  const hundredCompounds = {
    "நூறு": 100,
    "நூற்று": 100,
    "நூற்ற": 100,
    "இருநூறு": 200,
    "முன்னூறு": 300,
    "மூன்றுநூறு": 300,
    "நானூறு": 400,
    "ஐநூறு": 500,
    "ஆறுநூறு": 600,
    "எழுநூறு": 700,
    "எண்ணூறு": 800,
    "ஒன்பதுநூறு": 900,
  };
  const thousandCompounds = {
    "ஆயிரம்": 1000,
    "ஆயிரத்து": 1000,
    "இரண்டாயிரம்": 2000,
    "மூன்றாயிரம்": 3000,
    "நான்காயிரம்": 4000,
    "ஐந்தாயிரம்": 5000,
    "ஆறாயிரம்": 6000,
    "ஏழாயிரம்": 7000,
    "எட்டாயிரம்": 8000,
    "ஒன்பதாயிரம்": 9000,
  };

  const tokens = [
    ...Object.keys(thousandCompounds),
    ...Object.keys(hundredCompounds),
    ...Object.keys(teensMap),
    ...Object.keys(tensMap),
    ...Object.keys(unitsMap),
  ]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegex);
  const matches = text.toLowerCase().match(new RegExp(tokens.join("|"), "g")) || [];

  if (!matches.length) return null;

  let total = 0;
  let current = 0;

  for (const token of matches) {
    if (thousandCompounds[token]) {
      const value = thousandCompounds[token];
      total += value === 1000 ? (current || 1) * 1000 : value;
      current = 0;
    } else if (hundredCompounds[token]) {
      const value = hundredCompounds[token];
      if (value === 100) {
        total += (current || 1) * 100;
        current = 0;
      } else {
        current += value;
      }
    } else if (teensMap[token]) {
      current += teensMap[token];
    } else if (tensMap[token]) {
      current += tensMap[token];
    } else if (Object.prototype.hasOwnProperty.call(unitsMap, token)) {
      current += unitsMap[token];
    }
  }

  return total + current;
};

export const parseSpokenNumber = (text) => {
  const normalized = text.toLowerCase().replace(/,/g, "").trim();
  const decimalSpokenDigits = normalized.match(/(\d+)\s+(?:point|dot)\s+(\d+)/);
  if (decimalSpokenDigits) return `${decimalSpokenDigits[1]}.${decimalSpokenDigits[2]}`;

  const digits = normalized.match(/\d+(?:\.\d+)?/);
  if (digits) return digits[0];

  const number = parseTamilNumber(text);
  if (number !== null) return String(number);

  const smallNumbers = {
    zero: 0,
    oh: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
  };
  const tens = {
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90,
  };
  const ignoredWords = new Set(["and", "rupee", "rupees", "rs", "inr", "kg", "kgs", "kilo", "kilogram", "kilograms"]);
  const words = normalized.replace(/-/g, " ").split(/\s+/).filter(Boolean);
  const decimalIndex = words.indexOf("point") >= 0 ? words.indexOf("point") : words.indexOf("dot");
  const integerWords = decimalIndex >= 0 ? words.slice(0, decimalIndex) : words;
  const fractionalWords = decimalIndex >= 0 ? words.slice(decimalIndex + 1) : [];
  let total = 0;
  let current = 0;
  let foundNumber = false;

  for (const word of integerWords) {
    if (ignoredWords.has(word)) continue;
    if (Object.prototype.hasOwnProperty.call(smallNumbers, word)) {
      current += smallNumbers[word];
      foundNumber = true;
    } else if (Object.prototype.hasOwnProperty.call(tens, word)) {
      current += tens[word];
      foundNumber = true;
    } else if (word === "hundred") {
      current = (current || 1) * 100;
      foundNumber = true;
    } else if (word === "thousand") {
      total += (current || 1) * 1000;
      current = 0;
      foundNumber = true;
    } else {
      return null;
    }
  }

  if (!foundNumber) return null;
  const integer = total + current;
  if (decimalIndex < 0) return String(integer);

  const fractionalDigits = fractionalWords
    .filter((word) => !ignoredWords.has(word))
    .map((word) => {
      if (/^\d$/.test(word)) return word;
      return Object.prototype.hasOwnProperty.call(smallNumbers, word) && smallNumbers[word] < 10
        ? String(smallNumbers[word])
        : null;
    });

  return fractionalDigits.length && fractionalDigits.every((digit) => digit !== null)
    ? `${integer}.${fractionalDigits.join("")}`
    : null;
};

export const getSpeechErrorMessage = (error) => {
  const messages = {
    "not-allowed": "Microphone access was denied. Allow microphone access in your browser and try again.",
    "service-not-allowed": "Speech recognition is blocked by the browser. Check your microphone and site permissions.",
    "no-speech": "No speech was detected. Tap Speak and try again.",
    "audio-capture": "No microphone was found. Connect or enable a microphone and try again.",
    network: "Speech recognition needs a network connection. Check your connection and try again.",
    "language-not-supported": "Speech recognition does not support the selected language in this browser.",
  };
  return messages[error] || error || "Voice input failed. Please try again.";
};
