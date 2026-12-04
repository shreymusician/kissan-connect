import { canonicalState, districtKey } from "@workspace/api-zod";

export type Point = [lat: number, lon: number];

// APPROXIMATE town centres of mandis and district headquarters, good for telling which market
// is nearer, not for directions. Karnataka and the districts around it; the feed gives no positions.
const PLACES: Record<string, string> = {
  Karnataka: `bengaluru 12.97 77.59; binny mill bengaluru 12.97 77.57; bengaluru rural 13.25 77.71; bengaluru south 12.72 77.28;
    hubballi 15.36 75.12; dharwad 15.46 75.01; kundgol 15.26 75.25; navalgund 15.56 75.36; kalghatgi 15.18 74.97;
    shivamogga 13.93 75.57; thirthahalli 13.69 75.24; sagar 14.17 75.04; bhadravati 13.84 75.70; soraba 14.38 75.09; shikaripura 14.27 75.35; hosanagara 13.92 75.07;
    chikkamagaluru 13.32 75.77; kadur 13.55 76.01; tarikere 13.71 75.81; mudigere 13.13 75.64; koppa 13.53 75.36; sringeri 13.42 75.25; narasimharajapura 13.61 75.51;
    hassan 13.00 76.10; arsikere 13.31 76.26; channarayapatna 12.90 76.39; belur 13.16 75.86; sakleshpur 12.94 75.78; holenarasipur 12.79 76.24; arkalgud 12.76 76.06;
    tumakuru 13.34 77.10; tiptur 13.26 76.48; sira 13.74 76.90; madhugiri 13.66 77.21; kunigal 13.02 77.03; chikkanayakanahalli 13.42 76.62; gubbi 13.31 76.94; turuvekere 13.16 76.67; pavagada 14.10 77.28;
    kodagu 12.42 75.74; madikeri 12.42 75.74; kushalnagar 12.46 75.96; somwarpet 12.60 75.85; virajpet 12.20 75.80; gonikappal 12.18 75.92;
    mysuru 12.30 76.65; nanjangud 12.12 76.68; hunsur 12.31 76.29; periyapatna 12.34 76.10; t narasipura 12.21 76.90; kr nagar 12.44 76.38; hd kote 12.09 76.33; santhesargur 12.00 76.40;
    mandya 12.52 76.90; kr pet 12.66 76.49; maddur 12.58 77.04; malavalli 12.39 77.06; pandavapura 12.49 76.67; nagamangala 12.82 76.76; srirangapatna 12.42 76.69;
    chamarajanagar 11.92 76.94; gundlupet 11.81 76.69; kollegal 12.15 77.11; yelandur 12.05 77.03;
    kolar 13.14 78.13; bangarpet 12.99 78.18; malur 13.00 77.94; mulbagal 13.16 78.39; srinivaspur 13.34 78.21;
    chikkaballapur 13.43 77.73; bagepalli 13.78 77.79; gauribidanur 13.61 77.52; chintamani 13.40 78.06; sidlaghatta 13.39 77.86;
    doddaballapur 13.29 77.54; devanahalli 13.25 77.71; nelamangala 13.10 77.39; hosakote 13.07 77.80; ramanagara 12.72 77.28; channapatna 12.65 77.21; kanakapura 12.55 77.42; magadi 12.96 77.23;
    chitradurga 14.23 76.40; challakere 14.31 76.65; hiriyur 13.94 76.62; holalkere 14.04 76.18; hosadurga 13.80 76.29; molakalmuru 14.72 76.75;
    davangere 14.46 75.92; channagiri 14.02 75.93; harihara 14.51 75.81; honnali 14.24 75.65; jagalur 14.52 76.34;
    vijayanagara 15.27 76.39; hosapete 15.27 76.39; harapanahalli 14.79 75.99; kudligi 14.90 76.39; kottur 14.82 76.22; hoovinahadagali 15.02 75.93;
    ballari 15.14 76.92; kampli 15.40 76.60; siruguppa 15.63 76.89; sandur 15.09 76.55;
    koppal 15.35 76.15; gangavathi 15.43 76.53; kanakagiri 15.57 76.41; kushtagi 15.76 76.19; yelburga 15.61 76.01;
    raichur 16.21 77.36; sindhanur 15.77 76.76; lingasugur 16.16 76.52; manvi 15.99 77.05; devadurga 16.42 76.94;
    yadgir 16.77 77.14; shahapur 16.70 76.84; shorapur 16.52 76.76;
    kalaburagi 17.33 76.83; sedam 17.18 77.29; chincholi 17.47 77.42; aland 17.57 76.57; jewargi 17.02 76.77; afzalpur 17.20 76.36;
    bidar 17.91 77.52; basava kalayana 17.87 76.95; bhalki 18.04 77.21; humnabad 17.77 77.13;
    vijayapura 16.83 75.71; indi 17.18 75.95; sindagi 16.92 76.23; muddebihal 16.34 76.13; talikot 16.47 76.31; basavana bagevadi 16.57 75.97;
    bagalkot 16.18 75.70; hungund 16.06 76.06; jamkhandi 16.50 75.29; mudhol 16.33 75.28; badami 15.92 75.68; bilagi 16.35 75.62;
    belagavi 15.85 74.50; bailahongal 15.81 74.86; soundati 15.77 75.12; gokak 16.17 74.82; athani 16.73 75.06; chikodi 16.43 74.60; nippani 16.40 74.38; raibag 16.49 74.77; ramdurg 15.95 75.30; khanapur 15.64 74.51;
    gadag 15.43 75.63; rona 15.70 75.73; laxmeshwar 15.13 75.47; nargund 15.72 75.39; mundargi 15.21 75.88;
    haveri 14.79 75.40; ranebennur 14.62 75.63; byadgi 14.68 75.49; hirekerur 14.45 75.40; hangal 14.76 75.12; savanur 14.97 75.34; shiggaon 14.99 75.22;
    uttara kannada 14.81 74.13; sirsi 14.62 74.84; siddapur 14.34 74.89; yellapur 14.96 74.71; kumta 14.43 74.42; honnavar 14.28 74.44; haliyala 15.33 74.76; mundgod 14.97 75.04; ankola 14.66 74.30; bhatkal 13.99 74.56;
    udupi 13.34 74.75; kundapura 13.63 74.69; karkala 13.21 74.99;
    dakshina kannada 12.91 74.86; mangaluru 12.91 74.86; bantwala 12.89 75.03; belthangdi 12.99 75.30; puttur 12.76 75.20; sulya 12.56 75.39; moodbidri 13.07 74.99`,
  Kerala: `wayanad 11.61 76.08; kalpetta 11.61 76.08; pulpally 11.79 76.17; mananthavady 11.80 76.00; sulthanbathery 11.66 76.26; sulthan bathery 11.66 76.26;
    kannur 11.87 75.36; kasargod 12.50 74.99; kozhikode 11.25 75.78; malappuram 11.05 76.07; palakad 10.77 76.65; thirssur 10.53 76.21; ernakulam 9.98 76.28;
    idukki 9.85 76.97; kottayam 9.59 76.52; alappuzha 9.50 76.34; pathanamthitta 9.27 76.79; kollam 8.89 76.61; thiruvananthapuram 8.52 76.94`,
  "Tamil Nadu": `coimbatore 11.02 76.96; erode 11.34 77.73; salem 11.66 78.15; dharmapuri 12.13 78.16; krishnagiri 12.52 78.21; the nilgiris 11.41 76.70;
    namakkal 11.22 78.17; thiruppur 11.11 77.34; vellore 12.92 79.13; thirupathur 12.50 78.57; karur 10.96 78.08`,
  "Andhra Pradesh": `anantapur 14.68 77.60; chittoor 13.22 79.10; chittor 13.22 79.10; kurnool 15.83 78.04`,
  Telangana: `mahbubnagar 16.74 77.99; sangareddy 17.62 78.08`,
  Maharashtra: `kolhapur 16.70 74.24; sangli 16.85 74.58; solapur 17.66 75.91; sindhudurg 16.11 73.70; latur 18.40 76.57; dharashiv 18.18 76.04; osmanabad 18.18 76.04`,
  Goa: `north goa 15.50 73.83; south goa 15.27 73.96`,
};

// APPROXIMATE middles of the states, for the map of the whole country.
const STATES = `Andaman and Nicobar Islands 11.7 92.7; Andhra Pradesh 15.9 79.7; Arunachal Pradesh 28.2 94.7; Assam 26.2 92.9; Bihar 25.9 85.6; Chandigarh 30.73 76.78; Chhattisgarh 21.3 81.9; Dadra and Nagar Haveli and Daman and Diu 20.3 73.0; Delhi 28.65 77.15; Goa 15.35 74.05; Gujarat 22.7 71.6; Haryana 29.1 76.3; Himachal Pradesh 31.8 77.3; Jammu and Kashmir 33.5 75.2; Jharkhand 23.6 85.3; Karnataka 14.8 75.9; Kerala 10.4 76.4; Ladakh 34.2 77.6; Lakshadweep 10.6 72.6; Madhya Pradesh 23.5 78.3; Maharashtra 19.4 76.1; Manipur 24.7 93.9; Meghalaya 25.5 91.3; Mizoram 23.3 92.8; Nagaland 26.1 94.5; Odisha 20.5 84.4; Puducherry 11.93 79.8; Punjab 30.9 75.4; Rajasthan 26.6 73.8; Sikkim 27.5 88.5; Tamil Nadu 11.0 78.4; Telangana 17.9 79.1; Tripura 23.7 91.7; Uttar Pradesh 27.0 80.5; Uttarakhand 30.1 79.2; West Bengal 23.4 87.9`;

const CENTRES = new Map(
  STATES.split(";").map((entry): [string, Point] => {
    const words = entry.trim().split(/\s+/);
    const [lat, lon] = words.splice(-2).map(Number) as [number, number];
    return [words.join(" ").toLowerCase(), [lat, lon]];
  }),
);

export const stateCentre = (state: string): Point | null => CENTRES.get(canonicalState(state).toLowerCase() || state.toLowerCase()) ?? null;

const TABLE = new Map(
  Object.entries(PLACES).map(([state, list]) => [
    state,
    new Map(
      list.split(";").map((entry): [string, Point] => {
        const words = entry.trim().split(/\s+/);
        const [lat, lon] = words.splice(-2).map(Number) as [number, number];
        return [words.join(" "), [lat, lon]];
      }),
    ),
  ]),
);

/** "Binny Mill (FF&V) Bengaluru APMC" names the town "Binny Mill Bengaluru". */
const town = (market: string) => market.replace(/\(.*?\)/g, " ").replace(/\b(apmc|market|mkt|f&v|ff&v|grain|vfpck|sub yard)\b/gi, " ");

/** Where a market or district is, or null when it is not listed. */
export function placeAt(state: string, ...names: string[]): Point | null {
  const places = TABLE.get(canonicalState(state));
  if (!places) return null;
  for (const name of names) {
    const point = name && places.get(districtKey(town(name)));
    if (point) return point;
  }
  return null;
}

export function kilometres([lat1, lon1]: Point, [lat2, lon2]: Point): number {
  const rad = Math.PI / 180;
  const x = (lon2 - lon1) * rad * Math.cos(((lat1 + lat2) / 2) * rad);
  return 6371 * Math.hypot(x, (lat2 - lat1) * rad);
}

/** Whether the list knows the country around a point well enough to compare distances. */
export const covered = (point: Point) => [...TABLE.values()].some((places) => [...places.values()].some((p) => kilometres(point, p) < 100));
