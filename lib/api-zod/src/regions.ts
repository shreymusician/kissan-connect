/** Which state a pincode belongs to and which crops are commonly grown there. */

const split = (list: string) => list.split("|");

/** Commonly grown crops per state or union territory. A guide for the picker, not an official survey. */
const STATE_CROPS: Record<string, string[]> = {
  "Andaman and Nicobar Islands": split("Coconut|Arecanut|Paddy|Banana|Black Pepper|Vegetables"),
  "Andhra Pradesh": split("Paddy|Dry Chilli|Cotton|Groundnut|Maize|Sugarcane|Mango|Banana|Turmeric|Tomato|Chana|Tobacco"),
  "Arunachal Pradesh": split("Paddy|Maize|Ginger|Orange|Cardamom|Pineapple|Potato|Mustard"),
  Assam: split("Paddy|Tea|Jute|Mustard|Banana|Pineapple|Orange|Arecanut|Potato|Ginger"),
  Bihar: split("Paddy|Wheat|Maize|Litchi|Mango|Potato|Onion|Sugarcane|Masoor|Cauliflower|Jute"),
  Chandigarh: split("Wheat|Paddy|Maize|Potato|Vegetables"),
  Chhattisgarh: split("Paddy|Maize|Soybean|Chana|Tur (Arhar)|Wheat|Groundnut|Tomato"),
  "Dadra and Nagar Haveli and Daman and Diu": split("Paddy|Ragi|Mango|Sapota|Tur (Arhar)|Vegetables"),
  Delhi: split("Wheat|Paddy|Mustard|Cauliflower|Cabbage|Tomato|Bajra|Vegetables"),
  Goa: split("Paddy|Coconut|Cashew|Arecanut|Mango|Banana|Black Pepper|Pineapple"),
  Gujarat: split("Cotton|Groundnut|Cumin|Wheat|Bajra|Castor|Sesame|Mango|Banana|Onion|Potato|Sugarcane"),
  Haryana: split("Wheat|Paddy|Mustard|Bajra|Cotton|Sugarcane|Potato|Tomato|Guava|Chana"),
  "Himachal Pradesh": split("Apple|Wheat|Maize|Potato|Tomato|Peas|Ginger|Cauliflower|Cabbage|Barley"),
  "Jammu and Kashmir": split("Apple|Walnut|Saffron|Paddy|Maize|Wheat|Mustard|Vegetables"),
  Jharkhand: split("Paddy|Maize|Tur (Arhar)|Urad|Wheat|Potato|Tomato|Peas|Mustard"),
  Karnataka: split("Ragi|Paddy|Maize|Jowar|Tur (Arhar)|Sugarcane|Cotton|Groundnut|Sunflower|Coffee|Arecanut|Coconut|Tomato|Onion"),
  Kerala: split("Coconut|Rubber|Black Pepper|Cardamom|Coffee|Tea|Arecanut|Banana|Paddy|Cashew|Tapioca|Ginger"),
  Ladakh: split("Barley|Wheat|Peas|Apricot|Potato|Vegetables"),
  Lakshadweep: split("Coconut|Banana|Vegetables"),
  "Madhya Pradesh": split("Soybean|Wheat|Chana|Paddy|Maize|Mustard|Garlic|Onion|Cotton|Tur (Arhar)|Moong|Orange"),
  Maharashtra: split("Cotton|Sugarcane|Soybean|Onion|Jowar|Bajra|Tur (Arhar)|Pomegranate|Orange|Grapes|Banana|Turmeric"),
  Manipur: split("Paddy|Maize|Pineapple|Orange|Ginger|Turmeric|Mustard|Potato"),
  Meghalaya: split("Paddy|Maize|Potato|Ginger|Turmeric|Pineapple|Orange|Arecanut|Black Pepper"),
  Mizoram: split("Paddy|Maize|Ginger|Turmeric|Banana|Orange|Dry Chilli"),
  Nagaland: split("Paddy|Maize|Ginger|Pineapple|Orange|Potato|Cardamom"),
  Odisha: split("Paddy|Moong|Urad|Groundnut|Maize|Jute|Turmeric|Mango|Cashew|Brinjal|Tomato"),
  Puducherry: split("Paddy|Sugarcane|Groundnut|Coconut|Banana|Vegetables"),
  Punjab: split("Wheat|Paddy|Maize|Cotton|Sugarcane|Potato|Mustard|Peas|Orange"),
  Rajasthan: split("Bajra|Wheat|Mustard|Chana|Moong|Cumin|Coriander|Guar|Groundnut|Cotton|Garlic|Orange"),
  Sikkim: split("Cardamom|Ginger|Maize|Orange|Paddy|Turmeric|Potato"),
  "Tamil Nadu": split("Paddy|Sugarcane|Banana|Coconut|Groundnut|Cotton|Turmeric|Tapioca|Mango|Brinjal|Tea|Maize"),
  Telangana: split("Paddy|Cotton|Maize|Turmeric|Dry Chilli|Tur (Arhar)|Soybean|Mango|Tomato|Orange"),
  Tripura: split("Paddy|Jute|Rubber|Tea|Pineapple|Potato|Banana|Orange"),
  "Uttar Pradesh": split("Wheat|Paddy|Sugarcane|Potato|Mustard|Chana|Urad|Masoor|Mango|Guava|Bajra|Peas"),
  Uttarakhand: split("Wheat|Paddy|Ragi|Sugarcane|Potato|Apple|Litchi|Soybean|Peas"),
  "West Bengal": split("Paddy|Jute|Potato|Tea|Mustard|Brinjal|Cabbage|Cauliflower|Mango|Litchi|Wheat"),
};

/** Karnataka differs a lot from district to district, so these come first. Keys include older spellings. */
const DISTRICT_CROPS: [names: string, crops: string][] = [
  ["bagalkot|bagalkote", "Sugarcane|Jowar|Maize|Pomegranate|Onion|Wheat"],
  ["bangalore|bengaluru|bangalore rural|bengaluru rural|bengaluru urban", "Ragi|Mulberry|Tomato|Grapes|Mango|Cabbage"],
  ["belgaum|belagavi", "Sugarcane|Maize|Soybean|Jowar|Cotton|Tobacco"],
  ["bellary|ballari|vijayanagara", "Paddy|Cotton|Maize|Dry Chilli|Jowar|Pomegranate"],
  ["bidar", "Soybean|Tur (Arhar)|Urad|Moong|Sugarcane|Jowar"],
  ["bijapur|vijayapura", "Jowar|Tur (Arhar)|Grapes|Pomegranate|Sugarcane|Onion"],
  ["chamarajanagar|chamrajnagar", "Turmeric|Banana|Sugarcane|Ragi|Maize|Onion"],
  ["chikballapur|chikkaballapur|chikkaballapura", "Grapes|Mulberry|Ragi|Tomato|Maize|Mango"],
  ["chikmagalur|chikkamagaluru", "Coffee|Arecanut|Black Pepper|Coconut|Paddy|Cardamom"],
  ["chitradurga", "Groundnut|Maize|Onion|Arecanut|Coconut|Pomegranate"],
  ["dakshina kannada|udupi", "Arecanut|Coconut|Paddy|Cashew|Black Pepper|Rubber"],
  ["davangere|davanagere", "Maize|Paddy|Arecanut|Cotton|Onion|Ragi"],
  ["dharwad|gadag|haveri", "Cotton|Maize|Dry Chilli|Groundnut|Jowar|Moong|Onion"],
  ["gulbarga|kalaburagi|yadgir", "Tur (Arhar)|Jowar|Chana|Cotton|Sunflower|Paddy"],
  ["hassan", "Coffee|Potato|Coconut|Ragi|Maize|Black Pepper"],
  ["kodagu|coorg", "Coffee|Black Pepper|Cardamom|Paddy|Orange|Arecanut"],
  ["kolar", "Tomato|Mango|Mulberry|Ragi|Potato|Cabbage"],
  ["koppal|raichur", "Paddy|Cotton|Tur (Arhar)|Jowar|Pomegranate|Groundnut"],
  ["mandya", "Sugarcane|Paddy|Ragi|Coconut|Banana|Mulberry"],
  ["mysore|mysuru", "Paddy|Sugarcane|Ragi|Cotton|Tobacco|Banana"],
  ["ramanagara|ramanagar", "Mulberry|Ragi|Mango|Coconut|Banana|Tomato"],
  ["shimoga|shivamogga", "Arecanut|Paddy|Maize|Black Pepper|Ginger|Banana"],
  ["tumkur|tumakuru", "Coconut|Ragi|Groundnut|Arecanut|Mango|Paddy"],
  ["uttara kannada|karwar", "Arecanut|Paddy|Black Pepper|Cardamom|Coconut|Banana"],
];

export const STATE_NAMES = Object.keys(STATE_CROPS);

export const CROP_NAMES = split(
  "Tomato|Onion|Potato|Cabbage|Brinjal|Cauliflower|Peas|Garlic|Tapioca|Vegetables|" +
    "Banana|Mango|Apple|Pomegranate|Orange|Grapes|Guava|Sapota|Litchi|Pineapple|Apricot|Walnut|" +
    "Wheat|Paddy|Maize|Ragi|Bajra|Jowar|Barley|" +
    "Tur (Arhar)|Chana|Moong|Urad|Masoor|Guar|" +
    "Turmeric|Dry Chilli|Cumin|Black Pepper|Coriander|Ginger|Cardamom|Saffron|" +
    "Groundnut|Mustard|Soybean|Sunflower|Sesame|Castor|" +
    "Sugarcane|Cotton|Jute|Tobacco|Coffee|Tea|Rubber|Coconut|Arecanut|Cashew|Mulberry",
);

/** Shown when the place is not known yet. */
const COMMON = split("Paddy|Wheat|Maize|Tomato|Onion|Potato|Groundnut|Cotton|Sugarcane|Banana");

const simple = (text: string) =>
  text.toLowerCase().replace(/&/g, "and").replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();

const SPELLINGS: Record<string, string> = {
  chattisgarh: "Chhattisgarh",
  keralam: "Kerala",
  orissa: "Odisha",
  pondicherry: "Puducherry",
  uttaranchal: "Uttarakhand",
  "nct of delhi": "Delhi",
  "national capital territory of delhi": "Delhi",
  "new delhi": "Delhi",
  "andaman and nicobar": "Andaman and Nicobar Islands",
  "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
  "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
};

/** Karnataka districts that sources spell differently: the first of each group stands for all. */
const DISTRICT_SPELLINGS = [
  "bagalkot|bagalkote",
  "belagavi|belgaum",
  "ballari|bellary",
  "bengaluru|bangalore|bengaluru urban|bangalore urban",
  "bengaluru rural|bangalore rural",
  "bengaluru south|ramanagara|ramanagar|ramanagaram",
  "chamarajanagar|chamarajnagar|chamrajnagar",
  "chikkaballapur|chikkaballapura|chikballapur|chik ballapur",
  "chikkamagaluru|chikmagalur|chickmagalur|chikkamagalur",
  "dakshina kannada|south kanara",
  "davangere|davanagere",
  "kalaburagi|gulbarga",
  "kodagu|coorg",
  "mysuru|mysore",
  "shivamogga|shimoga",
  "tumakuru|tumkur",
  "uttara kannada|karwar|north kanara",
  "vijayapura|bijapur",
  "yadgir|yadgiri",
].map(split);

/** The same text for every spelling of a district, for comparing two sources. */
export const districtKey = (name: string) => DISTRICT_SPELLINGS.find((group) => group.includes(simple(name)))?.[0] ?? simple(name);

/** Every spelling a district is known by, in lower case, the current one first. */
export const districtSpellings = (name: string) => DISTRICT_SPELLINGS.find((group) => group.includes(simple(name))) ?? [simple(name)];

/** Matches a state name however it is written; "" when it is not recognised. */
export const canonicalState = (name: string) =>
  STATE_NAMES.find((s) => simple(s) === simple(name)) ?? SPELLINGS[simple(name)] ?? "";

/** Most specific first: the first matching prefix wins. */
const PREFIXES: [prefix: string, state: string][] = [
  ["160", "Chandigarh"], ["194", "Ladakh"],
  ["244", "Uttar Pradesh"], ["246", "Uttarakhand"], ["247", "Uttar Pradesh"], ["248", "Uttarakhand"], ["249", "Uttarakhand"],
  ["262", "Uttar Pradesh"], ["263", "Uttarakhand"],
  ["396", "Gujarat"], ["403", "Goa"], ["605", "Puducherry"], ["737", "Sikkim"], ["744", "Andaman and Nicobar Islands"],
  ["790", "Arunachal Pradesh"], ["791", "Arunachal Pradesh"], ["792", "Arunachal Pradesh"],
  ["793", "Meghalaya"], ["794", "Meghalaya"], ["795", "Manipur"], ["796", "Mizoram"],
  ["797", "Nagaland"], ["798", "Nagaland"], ["799", "Tripura"],
  ["814", "Jharkhand"], ["815", "Jharkhand"], ["816", "Jharkhand"], ["821", "Bihar"], ["824", "Bihar"],
  ["11", "Delhi"], ["12", "Haryana"], ["13", "Haryana"], ["14", "Punjab"], ["15", "Punjab"], ["16", "Punjab"],
  ["17", "Himachal Pradesh"], ["18", "Jammu and Kashmir"], ["19", "Jammu and Kashmir"],
  ["2", "Uttar Pradesh"],
  ["30", "Rajasthan"], ["31", "Rajasthan"], ["32", "Rajasthan"], ["33", "Rajasthan"], ["34", "Rajasthan"],
  ["36", "Gujarat"], ["37", "Gujarat"], ["38", "Gujarat"], ["39", "Gujarat"],
  ["40", "Maharashtra"], ["41", "Maharashtra"], ["42", "Maharashtra"], ["43", "Maharashtra"], ["44", "Maharashtra"],
  ["45", "Madhya Pradesh"], ["46", "Madhya Pradesh"], ["47", "Madhya Pradesh"], ["48", "Madhya Pradesh"],
  ["49", "Chhattisgarh"], ["50", "Telangana"], ["51", "Andhra Pradesh"], ["52", "Andhra Pradesh"], ["53", "Andhra Pradesh"],
  ["56", "Karnataka"], ["57", "Karnataka"], ["58", "Karnataka"], ["59", "Karnataka"],
  ["60", "Tamil Nadu"], ["61", "Tamil Nadu"], ["62", "Tamil Nadu"], ["63", "Tamil Nadu"], ["64", "Tamil Nadu"],
  ["67", "Kerala"], ["68", "Kerala"], ["69", "Kerala"],
  ["70", "West Bengal"], ["71", "West Bengal"], ["72", "West Bengal"], ["73", "West Bengal"], ["74", "West Bengal"],
  ["75", "Odisha"], ["76", "Odisha"], ["77", "Odisha"], ["78", "Assam"],
  ["80", "Bihar"], ["81", "Bihar"], ["82", "Jharkhand"], ["83", "Jharkhand"], ["84", "Bihar"], ["85", "Bihar"],
];

/** A good guess from the number alone, for when the pincode service cannot be reached. */
export const stateFromPincode = (pincode: string) =>
  PREFIXES.find(([prefix]) => pincode.startsWith(prefix))?.[1] ?? "";

/** Crops to offer for a place: the district's own first, then the rest of the state's. */
export function cropsFor(state: string, district = ""): string[] {
  const name = canonicalState(state);
  const local = name === "Karnataka" ? DISTRICT_CROPS.find(([names]) => split(names).includes(simple(district)))?.[1] : undefined;
  const all = [...(local ? split(local) : []), ...(STATE_CROPS[name] ?? COMMON)];
  return [...new Set(all)];
}
