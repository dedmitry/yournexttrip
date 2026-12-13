/**
 * Offline country recognition for trips.
 *
 * Looks for English country names (via Intl.DisplayNames), common aliases and
 * popular places in the trip title and
 * the stops' names and addresses. No network, no backend.
 *
 * Usage:
 *   detectTripCountries(trip)  // → ["JP"]
 *   countryFlag("JP")          // → "🇯🇵"
 *   countryName("JP")          // → "Japan"
 */

import type { Trip } from "@/types/trip";
import { COUNTRY_TO_CONTINENT } from "@/utils/countryToContinent";

// ---------------------------------------------------------------------------
// Dictionary
// ---------------------------------------------------------------------------

/** Aliases and places → ISO code(s). Several codes are comma-separated. */
const PLACES: Record<string, string> = {
    // Aliases and short forms
    "usa": "US", "u s a": "US", "united states": "US", "the states": "US",
    "uk": "GB", "u k": "GB", "britain": "GB", "great britain": "GB", "england": "GB",
    "scotland": "GB", "wales": "GB", "northern ireland": "GB",
    "holland": "NL", "czech republic": "CZ", "czechia": "CZ", "turkiye": "TR",
    "south korea": "KR", "korea": "KR", "north korea": "KP", "uae": "AE", "emirates": "AE",
    "ivory coast": "CI", "burma": "MM", "macedonia": "MK", "swaziland": "SZ",
    "cape verde": "CV", "east timor": "TL", "vatican": "VA", "bosnia": "BA",
    "drc": "CD", "dr congo": "CD", "republic of the congo": "CG",
    "russian federation": "RU", "persia": "IR", "lao": "LA",

    // Regions shared by countries
    "patagonia": "CL,AR", "scandinavia": "NO,SE,DK", "balkans": "HR,RS,BA,ME",
    "new south wales": "AU", "new mexico": "US", "new jersey": "US", "new england": "US",

    // North America
    "new york": "US", "nyc": "US", "manhattan": "US", "brooklyn": "US", "los angeles": "US",
    "san francisco": "US", "las vegas": "US", "chicago": "US", "miami": "US", "boston": "US",
    "seattle": "US", "washington dc": "US", "orlando": "US", "new orleans": "US",
    "honolulu": "US", "hawaii": "US", "maui": "US", "alaska": "US", "california": "US",
    "florida": "US", "texas": "US", "yosemite": "US", "grand canyon": "US", "yellowstone": "US",
    "nashville": "US", "austin": "US", "san diego": "US", "denver": "US", "philadelphia": "US",
    "toronto": "CA", "vancouver": "CA", "montreal": "CA", "quebec": "CA", "banff": "CA",
    "calgary": "CA", "ottawa": "CA", "niagara": "CA",
    "mexico city": "MX", "cancun": "MX", "tulum": "MX", "oaxaca": "MX", "playa del carmen": "MX",
    "puerto vallarta": "MX", "cabo": "MX", "guadalajara": "MX", "yucatan": "MX",
    "havana": "CU", "punta cana": "DO", "san juan": "PR",

    // South America
    "rio de janeiro": "BR", "rio": "BR", "sao paulo": "BR", "salvador da bahia": "BR",
    "florianopolis": "BR", "iguazu": "AR,BR", "buenos aires": "AR", "mendoza": "AR",
    "bariloche": "AR", "el chalten": "AR", "el calafate": "AR", "ushuaia": "AR",
    "santiago de chile": "CL", "valparaiso": "CL", "torres del paine": "CL", "atacama": "CL",
    "easter island": "CL", "lima": "PE", "cusco": "PE", "cuzco": "PE", "machu picchu": "PE",
    "arequipa": "PE", "bogota": "CO", "medellin": "CO", "cartagena": "CO", "quito": "EC",
    "galapagos": "EC", "la paz": "BO", "uyuni": "BO", "montevideo": "UY",

    // Europe
    "london": "GB", "edinburgh": "GB", "manchester": "GB", "liverpool": "GB", "oxford": "GB",
    "cambridge": "GB", "glasgow": "GB",
    "dublin": "IE", "galway": "IE",
    "paris": "FR", "versailles": "FR", "lyon": "FR", "marseille": "FR",
    "bordeaux": "FR", "provence": "FR", "normandy": "FR", "cannes": "FR", "chamonix": "FR",
    "strasbourg": "FR", "corsica": "FR", "mont saint michel": "FR", "french riviera": "FR",
    "rome": "IT", "roma": "IT", "milan": "IT", "milano": "IT", "venice": "IT", "venezia": "IT",
    "florence": "IT", "firenze": "IT", "naples": "IT", "napoli": "IT", "positano": "IT",
    "amalfi": "IT", "ravello": "IT", "sorrento": "IT", "capri": "IT", "pompeii": "IT",
    "tuscany": "IT", "siena": "IT", "pisa": "IT", "bologna": "IT", "verona": "IT",
    "lake como": "IT", "como": "IT", "cinque terre": "IT", "sicily": "IT", "palermo": "IT",
    "sardinia": "IT", "turin": "IT", "dolomites": "IT", "puglia": "IT",
    "madrid": "ES", "barcelona": "ES", "seville": "ES", "sevilla": "ES", "granada": "ES",
    "valencia": "ES", "malaga": "ES", "ibiza": "ES", "mallorca": "ES", "majorca": "ES",
    "tenerife": "ES", "canary islands": "ES", "bilbao": "ES", "san sebastian": "ES",
    "lisbon": "PT", "lisboa": "PT", "porto": "PT", "algarve": "PT", "madeira": "PT",
    "azores": "PT", "sintra": "PT",
    "berlin": "DE", "munich": "DE", "munchen": "DE", "hamburg": "DE", "frankfurt": "DE",
    "cologne": "DE", "dresden": "DE", "bavaria": "DE",
    "amsterdam": "NL", "rotterdam": "NL", "brussels": "BE", "bruges": "BE", "antwerp": "BE",
    "vienna": "AT", "wien": "AT", "salzburg": "AT", "innsbruck": "AT", "hallstatt": "AT",
    "zurich": "CH", "geneva": "CH", "lucerne": "CH", "interlaken": "CH", "zermatt": "CH",
    "bern": "CH", "prague": "CZ", "praha": "CZ", "budapest": "HU", "krakow": "PL",
    "warsaw": "PL", "gdansk": "PL", "copenhagen": "DK", "stockholm": "SE", "oslo": "NO",
    "bergen": "NO", "lofoten": "NO", "tromso": "NO", "helsinki": "FI", "lapland": "FI",
    "reykjavik": "IS", "athens": "GR", "santorini": "GR", "mykonos": "GR", "crete": "GR",
    "rhodes": "GR", "corfu": "GR", "thessaloniki": "GR", "istanbul": "TR",
    "cappadocia": "TR", "antalya": "TR", "dubrovnik": "HR", "zagreb": "HR",
    "hvar": "HR", "plitvice": "HR", "ljubljana": "SI", "bled": "SI", "kotor": "ME",
    "belgrade": "RS", "sarajevo": "BA", "mostar": "BA", "tirana": "AL", "bucharest": "RO",
    "transylvania": "RO", "sofia": "BG", "tallinn": "EE", "riga": "LV", "vilnius": "LT",
    "kyiv": "UA", "kiev": "UA", "lviv": "UA", "lvov": "UA", "odesa": "UA", "odessa": "UA",
    "kharkiv": "UA", "chisinau": "MD", "valletta": "MT", "moscow": "RU",
    "st petersburg": "RU", "saint petersburg": "RU",

    // Asia
    "tokyo": "JP", "kyoto": "JP", "osaka": "JP", "nara": "JP", "hiroshima": "JP",
    "hokkaido": "JP", "sapporo": "JP", "okinawa": "JP", "hakone": "JP", "nikko": "JP",
    "kanazawa": "JP", "fuji": "JP", "seoul": "KR", "busan": "KR", "jeju": "KR",
    "beijing": "CN", "shanghai": "CN", "xian": "CN", "chengdu": "CN", "guilin": "CN",
    "hong kong": "HK", "macau": "MO", "taipei": "TW",
    "bangkok": "TH", "phuket": "TH", "chiang mai": "TH", "krabi": "TH", "koh samui": "TH",
    "pattaya": "TH", "hanoi": "VN", "ho chi minh": "VN", "saigon": "VN", "ha long": "VN",
    "halong": "VN", "hoi an": "VN", "da nang": "VN", "siem reap": "KH", "angkor": "KH",
    "phnom penh": "KH", "luang prabang": "LA", "vientiane": "LA", "yangon": "MM",
    "bagan": "MM", "kuala lumpur": "MY", "penang": "MY", "langkawi": "MY", "borneo": "MY,ID",
    "bali": "ID", "ubud": "ID", "seminyak": "ID", "lombok": "ID", "jakarta": "ID",
    "yogyakarta": "ID", "komodo": "ID", "manila": "PH", "palawan": "PH", "el nido": "PH",
    "cebu": "PH", "boracay": "PH", "delhi": "IN", "new delhi": "IN", "mumbai": "IN",
    "goa": "IN", "jaipur": "IN", "agra": "IN", "kerala": "IN", "varanasi": "IN",
    "udaipur": "IN", "rajasthan": "IN", "kathmandu": "NP", "pokhara": "NP", "everest": "NP",
    "colombo": "LK", "kandy": "LK", "dubai": "AE", "abu dhabi": "AE",
    "doha": "QA", "muscat": "OM", "petra": "JO", "amman": "JO", "wadi rum": "JO",
    "jerusalem": "IL", "tel aviv": "IL", "beirut": "LB", "tbilisi": "GE", "batumi": "GE",
    "yerevan": "AM", "baku": "AZ", "samarkand": "UZ", "tashkent": "UZ", "almaty": "KZ",
    "ulaanbaatar": "MN",

    // Africa
    "marrakech": "MA", "marrakesh": "MA", "fes": "MA", "fez": "MA", "casablanca": "MA",
    "chefchaouen": "MA", "essaouira": "MA", "cairo": "EG", "luxor": "EG", "giza": "EG",
    "aswan": "EG", "hurghada": "EG", "sharm el sheikh": "EG", "tunis": "TN", "djerba": "TN",
    "cape town": "ZA", "johannesburg": "ZA", "kruger": "ZA", "durban": "ZA",
    "nairobi": "KE", "masai mara": "KE", "maasai mara": "KE", "mombasa": "KE",
    "zanzibar": "TZ", "serengeti": "TZ", "kilimanjaro": "TZ", "arusha": "TZ",
    "victoria falls": "ZW,ZM", "okavango": "BW", "windhoek": "NA", "sossusvlei": "NA",
    "accra": "GH", "lagos": "NG", "dakar": "SN", "addis ababa": "ET", "kigali": "RW",
    "mauritius": "MU", "seychelles": "SC",

    // Oceania
    "sydney": "AU", "melbourne": "AU", "brisbane": "AU", "perth": "AU", "cairns": "AU",
    "great barrier reef": "AU", "uluru": "AU", "tasmania": "AU", "gold coast": "AU",
    "adelaide": "AU", "auckland": "NZ", "queenstown": "NZ", "wellington": "NZ",
    "rotorua": "NZ", "milford sound": "NZ", "christchurch": "NZ", "fiji": "FJ",
    "bora bora": "PF", "tahiti": "PF",

    // US states ("Georgia" is left to the country; "Washington" is the state or DC, both US)
    "alabama": "US", "arizona": "US", "arkansas": "US", "colorado": "US",
    "connecticut": "US", "delaware": "US", "idaho": "US", "illinois": "US", "indiana": "US",
    "iowa": "US", "kansas": "US", "kentucky": "US", "louisiana": "US", "maine": "US",
    "maryland": "US", "massachusetts": "US", "michigan": "US", "minnesota": "US",
    "mississippi": "US", "missouri": "US", "montana": "US", "nebraska": "US", "nevada": "US",
    "new hampshire": "US", "new york state": "US", "north carolina": "US",
    "north dakota": "US", "ohio": "US", "oklahoma": "US", "oregon": "US",
    "pennsylvania": "US", "rhode island": "US", "south carolina": "US", "south dakota": "US",
    "tennessee": "US", "utah": "US", "vermont": "US", "virginia": "US", "west virginia": "US",
    "washington": "US", "wisconsin": "US", "wyoming": "US",

    // Canadian provinces, Australian states
    "ontario": "CA", "british columbia": "CA", "alberta": "CA", "nova scotia": "CA",
    "manitoba": "CA", "saskatchewan": "CA", "new brunswick": "CA", "newfoundland": "CA",
    "yukon": "CA", "victoria australia": "AU", "queensland": "AU", "south australia": "AU",
    "western australia": "AU", "northern territory": "AU",
};

/**
 * Checked on the original text, case-sensitive: in lowercase "us" is just a word.
 * Also US-style addresses: "Bar Harbor, ME 04609".
 */
const CASED: [RegExp, string][] = [
    [/(?<![\p{L}.])U\.?S\.?(?:A\.?)?(?![\p{L}])/u, "US"],
    [/(?<![\p{L}.])U\.?K\.?(?![\p{L}])/u, "GB"],
    [/(?<![\p{L}])UAE(?![\p{L}])/u, "AE"],
    [/,\s*[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/, "US"],
];

/** Names that are too often something else to count on their own. */
const SKIP_NAMES = new Set(["jersey", "georgia", "chad", "jordan", "turkey", "guernsey"]);

const WEIGHT = { title: 3, address: 2, name: 1 } as const;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Lowercase, no accents, letters and digits only, single spaces. */
const normalize = (s: string): string =>
    s
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[’'`.]/g, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** English only: detection and display never depend on the browser's language. */
const englishNames = new Intl.DisplayNames(["en"], { type: "region" });

let matcher: { re: RegExp; lookup: Map<string, string[]> } | null = null;

/** Builds the term → codes table and one regex for it, once, on first use. */
function getMatcher() {
    if (matcher) return matcher;

    const lookup = new Map<string, string[]>();
    const add = (term: string, codes: string[]) => {
        const key = normalize(term);
        if (key.length < 2 || lookup.has(key)) return;
        lookup.set(key, codes);
    };

    for (const [term, codes] of Object.entries(PLACES)) add(term, codes.split(","));

    for (const code of Object.keys(COUNTRY_TO_CONTINENT)) {
        const name = englishNames.of(code);
        if (!name || name === code) continue;
        // "Myanmar (Burma)" → also "Myanmar"; "Congo - Kinshasa" → also "Congo Kinshasa"
        for (const variant of [name, name.replace(/\s*\(.*\)\s*/, ""), name.split(/\s+[-–]\s+/)[0]]) {
            const key = normalize(variant);
            if (!SKIP_NAMES.has(key)) add(variant, [code]);
        }
    }

    // Longest first, so "new south wales" wins over "wales" at the same spot.
    const terms = [...lookup.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
    const re = new RegExp(`(?:^| )(${terms.join("|")})(?= |$)`, "g");

    matcher = { re, lookup };
    return matcher;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Country codes found in a piece of text, in order of appearance. */
export function detectCountries(text: string): string[] {
    const { re, lookup } = getMatcher();
    const found: string[] = [];
    for (const m of normalize(text).matchAll(re)) {
        for (const code of lookup.get(m[1]) ?? []) found.push(code);
    }
    for (const [pattern, code] of CASED) {
        if (pattern.test(text)) found.push(code);
    }
    return found;
}

/**
 * The trip's countries, most mentioned first (at most `max`).
 * The title counts most, then stop addresses, then stop names.
 */
export function detectTripCountries(trip: Trip, max = 3): string[] {
    const score = new Map<string, number>();
    const add = (text: string, weight: number) => {
        if (!text) return;
        for (const code of new Set(detectCountries(text))) {
            score.set(code, (score.get(code) ?? 0) + weight);
        }
    };

    add(trip.meta.title, WEIGHT.title);
    add(trip.meta.destination, WEIGHT.title);
    for (const s of trip.stops) {
        add(s.address, WEIGHT.address);
        add(s.name, WEIGHT.name);
    }

    if (score.size === 0) return [];

    // Drop stray mentions (a layover, "French bakery"…) when one country clearly leads.
    const top = Math.max(...score.values());
    return [...score.entries()]
        .filter(([, s]) => s >= top * 0.3)
        .sort((a, b) => b[1] - a[1])
        .slice(0, max)
        .map(([code]) => code);
}

/** "JP" → "🇯🇵" (regional indicator symbols). */
export function countryFlag(code: string): string {
    return code
        .toUpperCase()
        .replace(/[A-Z]/g, (c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65));
}

/** "JP" → "Japan" (English). */
export function countryName(code: string): string {
    try {
        return englishNames.of(code) ?? code;
    } catch {
        return code;
    }
}
