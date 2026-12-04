import type { Language } from "@workspace/api-zod";

// Hindi and Kannada names for common crops and states, so these never depend on AI translation.
const NAMES: Record<string, [hi: string, kn: string]> = {
  Tomato: ["टमाटर", "ಟೊಮೆಟೊ"],
  Onion: ["प्याज़", "ಈರುಳ್ಳಿ"],
  Potato: ["आलू", "ಆಲೂಗಡ್ಡೆ"],
  Cabbage: ["पत्ता गोभी", "ಎಲೆಕೋಸು"],
  Brinjal: ["बैंगन", "ಬದನೆಕಾಯಿ"],
  Banana: ["केला", "ಬಾಳೆಹಣ್ಣು"],
  Mango: ["आम", "ಮಾವು"],
  Apple: ["सेब", "ಸೇಬು"],
  Pomegranate: ["अनार", "ದಾಳಿಂಬೆ"],
  Orange: ["संतरा", "ಕಿತ್ತಳೆ"],
  Wheat: ["गेहूं", "ಗೋಧಿ"],
  Paddy: ["धान", "ಭತ್ತ"],
  Maize: ["मक्का", "ಮೆಕ್ಕೆಜೋಳ"],
  Ragi: ["रागी", "ರಾಗಿ"],
  Bajra: ["बाजरा", "ಸಜ್ಜೆ"],
  "Tur (Arhar)": ["तूर (अरहर)", "ತೊಗರಿ"],
  Chana: ["चना", "ಕಡಲೆ"],
  Moong: ["मूंग", "ಹೆಸರು"],
  Urad: ["उड़द", "ಉದ್ದು"],
  Turmeric: ["हल्दी", "ಅರಿಶಿನ"],
  "Dry Chilli": ["सूखी मिर्च", "ಒಣ ಮೆಣಸಿನಕಾಯಿ"],
  Cumin: ["जीरा", "ಜೀರಿಗೆ"],
  "Black Pepper": ["काली मिर्च", "ಕರಿಮೆಣಸು"],
  Groundnut: ["मूंगफली", "ಶೇಂಗಾ"],
  Mustard: ["सरसों", "ಸಾಸಿವೆ"],
  Soybean: ["सोयाबीन", "ಸೋಯಾಬೀನ್"],
  Sunflower: ["सूरजमुखी", "ಸೂರ್ಯಕಾಂತಿ"],
  "Andhra Pradesh": ["आंध्र प्रदेश", "ಆಂಧ್ರ ಪ್ರದೇಶ"],
  Gujarat: ["गुजरात", "ಗುಜರಾತ್"],
  "Himachal Pradesh": ["हिमाचल प्रदेश", "ಹಿಮಾಚಲ ಪ್ರದೇಶ"],
  Karnataka: ["कर्नाटक", "ಕರ್ನಾಟಕ"],
  Kerala: ["केरल", "ಕೇರಳ"],
  "Madhya Pradesh": ["मध्य प्रदेश", "ಮಧ್ಯ ಪ್ರದೇಶ"],
  Maharashtra: ["महाराष्ट्र", "ಮಹಾರಾಷ್ಟ್ರ"],
  Punjab: ["पंजाब", "ಪಂಜಾಬ್"],
  Rajasthan: ["राजस्थान", "ರಾಜಸ್ಥಾನ"],
  "Tamil Nadu": ["तमिलनाडु", "ತಮಿಳುನಾಡು"],
  Telangana: ["तेलंगाना", "ತೆಲಂಗಾಣ"],
  "Uttar Pradesh": ["उत्तर प्रदेश", "ಉತ್ತರ ಪ್ರದೇಶ"],
};

export const CROPS = Object.keys(NAMES).slice(0, 27);
export const STATES = Object.keys(NAMES).slice(27);

export const localName = (name: string, lang: Language) =>
  lang === "en" ? name : (NAMES[name]?.[lang === "hi" ? 0 : 1] ?? name);
