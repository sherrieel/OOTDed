/**
 * Approximate locations for local discovery. Everything works at city level: a place is a city's
 * centre point, never an exact address or GPS position. Cities and ZIP codes are looked up in a
 * small bundled list (no third-party geocoding service), so a ZIP is matched to the city that
 * owns its first three digits.
 */

export interface Place {
  /** "Ann Arbor, MI" */
  label: string;
  lat: number;
  lng: number;
}

/** The browsing location and search radius in miles (null radius = all locations). */
export interface LocationPref {
  place: Place | null;
  radius: number | null;
}

export const RADII = [5, 10, 25, 50, 100] as const;
export const DEFAULT_RADIUS = 25;
export const newLocationPref = (): LocationPref => ({ place: null, radius: DEFAULT_RADIUS });

interface City {
  name: string;
  state: string;
  lat: number;
  lng: number;
  /** Exact 5-digit ZIP codes in this city. */
  zips?: string[];
  /** First three digits of ZIP codes this city stands for when no exact ZIP matches. */
  zip3?: string[];
  aliases?: string[];
}

const c = (
  name: string,
  state: string,
  lat: number,
  lng: number,
  zip3: string[] = [],
  zips: string[] = [],
  aliases: string[] = [],
): City => ({ name, state, lat, lng, zip3, zips, aliases });

export const CITIES: City[] = [
  // Southeast Michigan and the rest of the state
  c(
    "Ann Arbor",
    "MI",
    42.28,
    -83.74,
    ["481"],
    ["48103", "48104", "48105", "48106", "48107", "48108", "48109"],
  ),
  c("Ypsilanti", "MI", 42.24, -83.61, [], ["48197", "48198"]),
  c("Saline", "MI", 42.17, -83.78, [], ["48176"]),
  c("Dearborn", "MI", 42.32, -83.18, [], ["48120", "48124", "48126", "48128"]),
  c("Canton", "MI", 42.31, -83.48, [], ["48187", "48188"]),
  c("Plymouth", "MI", 42.37, -83.47, [], ["48170"]),
  c("Livonia", "MI", 42.37, -83.35, [], ["48150", "48152", "48154"]),
  c("Brighton", "MI", 42.53, -83.78, [], ["48114", "48116"]),
  c("Detroit", "MI", 42.33, -83.05, ["482"]),
  c("Ferndale", "MI", 42.46, -83.13, [], ["48220"]),
  c("Royal Oak", "MI", 42.49, -83.14, ["480"], ["48067", "48073"]),
  c("Troy", "MI", 42.61, -83.15, [], ["48083", "48084", "48085", "48098"]),
  c("Novi", "MI", 42.48, -83.48, ["483"], ["48374", "48375", "48377"]),
  c("Flint", "MI", 43.01, -83.69, ["484", "485"]),
  c("Lansing", "MI", 42.73, -84.56, ["489"]),
  c("East Lansing", "MI", 42.74, -84.48, ["488"], ["48823", "48824", "48825", "48826"]),
  c("Kalamazoo", "MI", 42.29, -85.59, ["490", "491"]),
  c("Grand Rapids", "MI", 42.96, -85.67, ["493", "494", "495"]),
  // Midwest
  c("Toledo", "OH", 41.65, -83.54, ["434", "435", "436"]),
  c("Cleveland", "OH", 41.5, -81.69, ["440", "441"]),
  c("Columbus", "OH", 39.96, -83.0, ["430", "431", "432"]),
  c("Cincinnati", "OH", 39.1, -84.51, ["450", "451", "452"]),
  c("Indianapolis", "IN", 39.77, -86.16, ["460", "461", "462"]),
  c("Chicago", "IL", 41.88, -87.63, ["600", "601", "604", "605", "606", "607", "608"]),
  c("Evanston", "IL", 42.05, -87.69, ["602"]),
  c("Oak Park", "IL", 41.89, -87.78, ["603"]),
  c("Milwaukee", "WI", 43.04, -87.91, ["530", "531", "532"]),
  c("Madison", "WI", 43.07, -89.4, ["535", "537"]),
  c("Minneapolis", "MN", 44.98, -93.27, ["553", "554", "555"]),
  c("Saint Paul", "MN", 44.95, -93.09, ["550", "551"], [], ["st paul", "st. paul"]),
  c("St. Louis", "MO", 38.63, -90.2, ["630", "631"], [], ["saint louis", "st louis"]),
  c("Kansas City", "MO", 39.1, -94.58, ["640", "641"]),
  // Northeast
  c(
    "New York",
    "NY",
    40.78,
    -73.97,
    ["100", "101", "102"],
    [],
    ["new york city", "nyc", "manhattan"],
  ),
  c("Brooklyn", "NY", 40.68, -73.94, ["112"]),
  c("Queens", "NY", 40.73, -73.79, ["110", "113", "114", "116"]),
  c("Jersey City", "NJ", 40.72, -74.08, ["073"]),
  c("Hoboken", "NJ", 40.74, -74.03, [], ["07030"]),
  c("Boston", "MA", 42.36, -71.06, ["021", "022"]),
  c("Cambridge", "MA", 42.37, -71.11, [], ["02138", "02139", "02140", "02141", "02142"]),
  c("Providence", "RI", 41.82, -71.41, ["029"]),
  c("New Haven", "CT", 41.31, -72.92, ["065"]),
  c("Philadelphia", "PA", 39.95, -75.17, ["190", "191"]),
  c("Pittsburgh", "PA", 40.44, -79.99, ["150", "151", "152"]),
  c("Baltimore", "MD", 39.29, -76.61, ["212"]),
  c(
    "Washington",
    "DC",
    38.91,
    -77.04,
    ["200", "202", "203", "204", "205"],
    [],
    ["washington dc", "dc"],
  ),
  // South
  c("Charlotte", "NC", 35.23, -80.84, ["282"]),
  c("Raleigh", "NC", 35.78, -78.64, ["276"]),
  c("Durham", "NC", 35.99, -78.9, ["277"]),
  c("Atlanta", "GA", 33.75, -84.39, ["303"]),
  c("Nashville", "TN", 36.16, -86.78, ["372"]),
  c("Miami", "FL", 25.76, -80.19, ["330", "331"]),
  c("Orlando", "FL", 28.54, -81.38, ["327", "328"]),
  c("Tampa", "FL", 27.95, -82.46, ["335", "336"]),
  c("New Orleans", "LA", 29.95, -90.07, ["700", "701"]),
  c("Dallas", "TX", 32.78, -96.8, ["750", "751", "752", "753"]),
  c("Houston", "TX", 29.76, -95.37, ["770", "772", "773", "774", "775"]),
  c("Austin", "TX", 30.27, -97.74, ["786", "787"]),
  c("San Antonio", "TX", 29.42, -98.49, ["780", "781", "782"]),
  // West
  c("Denver", "CO", 39.74, -104.99, ["800", "801", "802"]),
  c("Boulder", "CO", 40.01, -105.27, ["803"]),
  c("Phoenix", "AZ", 33.45, -112.07, ["850", "852", "853"]),
  c("Las Vegas", "NV", 36.17, -115.14, ["889", "890", "891"]),
  c("Salt Lake City", "UT", 40.76, -111.89, ["840", "841"]),
  c("Los Angeles", "CA", 34.05, -118.24, ["900", "901"], [], ["la"]),
  c("Santa Monica", "CA", 34.02, -118.49, ["904"]),
  c("Pasadena", "CA", 34.15, -118.14, ["910", "911"]),
  c("Long Beach", "CA", 33.77, -118.19, ["907", "908"]),
  c("Irvine", "CA", 33.68, -117.83, ["926", "927"]),
  c("San Diego", "CA", 32.72, -117.16, ["919", "920", "921"]),
  c("San Francisco", "CA", 37.77, -122.42, ["940", "941"], [], ["sf"]),
  c("Oakland", "CA", 37.8, -122.27, ["945", "946"]),
  c("Berkeley", "CA", 37.87, -122.27, ["947"]),
  c("San Jose", "CA", 37.34, -121.89, ["950", "951"]),
  c("Sacramento", "CA", 38.58, -121.49, ["956", "957", "958"]),
  c("Portland", "OR", 45.52, -122.68, ["970", "971", "972"]),
  c("Seattle", "WA", 47.61, -122.33, ["980", "981"]),
  c("Honolulu", "HI", 21.31, -157.86, ["967", "968"]),
];

const toPlace = (city: City): Place => ({
  label: `${city.name}, ${city.state}`,
  lat: city.lat,
  lng: city.lng,
});

const norm = (s: string) => s.toLowerCase().replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();

/** Every way a city can be typed: "ann arbor", "ann arbor mi", aliases. */
const names = (city: City) => {
  const base = [city.name, ...(city.aliases ?? [])].map(norm);
  return [...base, ...base.map((n) => `${n} ${city.state.toLowerCase()}`)];
};

/** Finds a city by name ("Ann Arbor", "ann arbor, mi") or ZIP code ("48104"). */
export function findPlace(input: string): Place | null {
  const text = input.trim();
  if (/^\d{5}$/.test(text)) {
    const exact = CITIES.find((city) => city.zips?.includes(text));
    const byPrefix = CITIES.find((city) => city.zip3?.includes(text.slice(0, 3)));
    const city = exact ?? byPrefix;
    return city ? toPlace(city) : null;
  }
  const q = norm(text);
  if (!q) return null;
  const city = CITIES.find((x) => names(x).includes(q));
  return city ? toPlace(city) : null;
}

/** Cities whose name starts with (or contains) what was typed, for suggestions. */
export function suggestPlaces(input: string, limit = 6): Place[] {
  const q = norm(input);
  if (!q || /^\d+$/.test(q)) return [];
  const starts = CITIES.filter((x) => names(x).some((n) => n.startsWith(q)));
  const contains = CITIES.filter((x) => !starts.includes(x) && norm(x.name).includes(q));
  return [...starts, ...contains].slice(0, limit).map(toPlace);
}

const RAD = Math.PI / 180;
/** Great-circle distance in miles. */
export function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

/**
 * The closest bundled city to a position from the browser's location permission. Only the city is
 * kept; the precise position is never stored or sent anywhere.
 */
export function nearestPlace(lat: number, lng: number): { place: Place; miles: number } {
  let best = CITIES[0];
  let bestMiles = Infinity;
  for (const city of CITIES) {
    const d = milesBetween({ lat, lng }, city);
    if (d < bestMiles) [best, bestMiles] = [city, d];
  }
  return { place: toPlace(best), miles: bestMiles };
}

/** Miles from the browsing location to a listing's area, or null when either is unknown. */
export function distanceTo(from: Place | null, to: Place | undefined): number | null {
  if (!from || !to) return null;
  return milesBetween(from, to);
}

/** "Under 5 mi", "12 mi": approximate on purpose (both ends are city centres). */
export function distanceLabel(miles: number | null): string | null {
  if (miles === null) return null;
  if (miles < 5) return "Under 5 mi";
  return `${Math.round(miles)} mi`;
}

/** "Ann Arbor, MI · 12 mi", or just the city when no browsing location is set. */
export function placeLine(from: Place | null, to: Place | undefined): string | null {
  if (!to) return null;
  const d = distanceLabel(distanceTo(from, to));
  return d ? `${to.label} · ${d}` : to.label;
}

export const radiusLabel = (radius: number | null) =>
  radius === null ? "All locations" : `Within ${radius} mi`;

/** Whether a listing's area is inside the browsing radius (always true for "All locations"). */
export function withinRadius(pref: LocationPref, to: Place | undefined) {
  if (!pref.place || pref.radius === null) return true;
  const d = distanceTo(pref.place, to);
  return d !== null && d <= pref.radius;
}

/** Asks the browser for the person's position (needs their permission) and snaps it to a city. */
export function locateMe(): Promise<{ place: Place; miles: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(
        new Error("This browser can’t share your location. Enter a city or ZIP code instead."),
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(nearestPlace(pos.coords.latitude, pos.coords.longitude)),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location permission was declined. Enter a city or ZIP code instead."
              : "Couldn’t find your location. Enter a city or ZIP code instead.",
          ),
        ),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  });
}
