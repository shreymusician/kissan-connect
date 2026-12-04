import type { Price, PriceCategory, Trend } from "@workspace/api-zod";

// ILLUSTRATIVE SAMPLE DATA. These are not real market quotes.
type Row = [crop: string, category: PriceCategory, state: string, market: string, modal: number, trend: Trend];

const rows: Row[] = [
  ["Tomato", "vegetables", "Karnataka", "Kolar", 1800, "rising"],
  ["Onion", "vegetables", "Maharashtra", "Lasalgaon", 2200, "falling"],
  ["Potato", "vegetables", "Uttar Pradesh", "Agra", 1250, "stable"],
  ["Cabbage", "vegetables", "Karnataka", "Bengaluru", 1100, "stable"],
  ["Brinjal", "vegetables", "Tamil Nadu", "Coimbatore", 2400, "rising"],
  ["Banana", "fruits", "Tamil Nadu", "Trichy", 2100, "stable"],
  ["Mango", "fruits", "Andhra Pradesh", "Vijayawada", 5200, "rising"],
  ["Apple", "fruits", "Himachal Pradesh", "Shimla", 8500, "falling"],
  ["Pomegranate", "fruits", "Maharashtra", "Solapur", 7600, "rising"],
  ["Orange", "fruits", "Maharashtra", "Nagpur", 3400, "stable"],
  ["Wheat", "grains", "Punjab", "Khanna", 2550, "stable"],
  ["Wheat", "grains", "Madhya Pradesh", "Indore", 2700, "rising"],
  ["Paddy", "grains", "Punjab", "Amritsar", 2400, "stable"],
  ["Maize", "grains", "Karnataka", "Davangere", 2150, "falling"],
  ["Ragi", "grains", "Karnataka", "Tumakuru", 4200, "rising"],
  ["Bajra", "grains", "Rajasthan", "Jaipur", 2450, "stable"],
  ["Tur (Arhar)", "pulses", "Karnataka", "Kalaburagi", 7400, "falling"],
  ["Chana", "pulses", "Madhya Pradesh", "Indore", 6100, "rising"],
  ["Moong", "pulses", "Rajasthan", "Merta City", 7900, "stable"],
  ["Urad", "pulses", "Uttar Pradesh", "Lalitpur", 7200, "stable"],
  ["Turmeric", "spices", "Telangana", "Nizamabad", 13500, "rising"],
  ["Dry Chilli", "spices", "Andhra Pradesh", "Guntur", 14800, "falling"],
  ["Cumin", "spices", "Gujarat", "Unjha", 21500, "stable"],
  ["Black Pepper", "spices", "Kerala", "Kochi", 62000, "rising"],
  ["Groundnut", "oilseeds", "Gujarat", "Rajkot", 6200, "stable"],
  ["Mustard", "oilseeds", "Rajasthan", "Alwar", 6050, "rising"],
  ["Soybean", "oilseeds", "Madhya Pradesh", "Ujjain", 4400, "falling"],
  ["Sunflower", "oilseeds", "Karnataka", "Raichur", 5900, "stable"],
];

export const samplePrices = (): Price[] =>
  rows.map(([crop, category, state, market, modal, trend], i) => ({
    id: `sample-${i}`,
    crop,
    category,
    state,
    market,
    modalPrice: modal,
    minPrice: Math.round((modal * 0.88) / 10) * 10,
    maxPrice: Math.round((modal * 1.12) / 10) * 10,
    trend,
    date: new Date().toISOString().slice(0, 10),
  }));
