/**
 * Photos that illustrate each scheme, from Wikimedia Commons, kept in public/schemes. They are not
 * official scheme artwork. Most of the licences ask for the maker to be named beside the picture.
 */
export interface SchemePhoto {
  src: string;
  by: string;
  licence: string;
  /** Page on Wikimedia Commons with the original and its licence */
  page: string;
  /** Which part to keep in view when the picture is cropped */
  focus: string;
  /** Colours of the scheme's headline band, taken from its picture */
  tone: string;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`;

export const SCHEME_PHOTOS: Record<string, SchemePhoto> = {
  "pm-kisan": {
    src: "/schemes/pm-kisan.jpg",
    by: "Nanditha Gogate, WELL Labs",
    licence: "CC BY-SA 4.0",
    page: commons("Farmer manually harvesting rice in Raichur, Karnataka.jpg"),
    focus: "object-[70%_center]",
    tone: "bg-leaf-900 text-white",
  },
  pmfby: {
    src: "/schemes/pmfby.jpg",
    by: "Vis M",
    licence: "CC BY-SA 4.0",
    page: commons("Flooding in Kumarakom fields 2023-07.jpg"),
    focus: "object-[center_65%]",
    tone: "bg-sky-900 text-white",
  },
  kcc: {
    src: "/schemes/kcc.jpg",
    by: "CIAT",
    licence: "CC BY-SA 2.0",
    page: commons("Agriculture in India tractor farming Punjab preparing field for a wheat crop without burning previous crop stalk.jpg"),
    focus: "object-center",
    tone: "bg-red-900 text-white",
  },
  "soil-health-card": {
    src: "/schemes/soil-health-card.jpg",
    by: "USDA NRCS Montana",
    licence: "Public domain",
    page: commons("Soil Survey13 (24211412897).jpg"),
    focus: "object-center",
    tone: "bg-amber-950 text-white",
  },
  "pm-kusum": {
    src: "/schemes/pm-kusum.jpg",
    by: "SMMIMAGES",
    licence: "CC BY-SA 4.0",
    page: commons("SOLAR POWER IRRIGATION RICE FARMING.jpg"),
    focus: "object-center",
    tone: "bg-sun text-leaf-900",
  },
  "e-nam": {
    src: "/schemes/e-nam.jpg",
    by: "McKay Savage",
    licence: "CC BY 2.0",
    page: commons("India - Koyambedu Market - Market 06 (3986891340).jpg"),
    focus: "object-center",
    tone: "bg-orange-800 text-white",
  },
};
