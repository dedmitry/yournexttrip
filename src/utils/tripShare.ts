import LZString from "lz-string";
import { Trip, TripStatus, StopType } from "@/types/trip";
import { getSubtypes } from "@/lib/config";

/*
 * Share links carry the whole trip inside the URL fragment:
 *
 *   /trip/shared#trip=2.<base64url(deflate-raw(JSON))>
 *
 * The fragment is never sent to the server, so server URL limits don't apply.
 *
 * Format v2 (current) packs the trip as positional arrays:
 *   [meta, stops, checklist, notes]
 *   meta      = [title, destination, dateFrom, dateTo, travelers, status#, rating]
 *   stop      = [day, type#, subtype# | subtype, time, name, address, toMap,
 *                details, link, budget, duration, travelNext, notes,
 *                group, chosen 1]   (group 0 / not chosen = dropped)
 *   checklist = [text, checked 1|0, category]
 *   note      = [title, body, pin 1|0]
 * "#" = index into the lists below. Trailing empty values are dropped, and ids
 * are not sent: the importer renumbers everything.
 *
 * NEVER reorder these lists or array positions: old links would decode wrongly.
 * Only append. When a field is added to Trip, append it to the matching array
 * in both pack and unpack.
 *
 * Format v1 (legacy, no "2." prefix) is lz-string over short-keyed objects.
 * It is still decoded so old links keep working, and still encoded when the
 * browser lacks CompressionStream.
 */

const V2_PREFIX = "2.";
const STOP_TYPES: StopType[] = ["transit", "stay", "place", "food"];
const STATUSES: TripStatus[] = ["planning", "ongoing", "completed"];

type Packed = unknown[];

// ─── v2 pack / unpack ─────────────────────────────────────────────────────────

/** Drops trailing "", null, undefined and false so they cost nothing. */
const trim = (arr: unknown[]): unknown[] => {
    let end = arr.length;
    while (end > 0 && (arr[end - 1] === "" || arr[end - 1] == null || arr[end - 1] === false)) end--;
    return arr.slice(0, end);
};

const str = (v: unknown): string => (typeof v === "string" ? v : "");

const packV2 = (trip: Trip): Packed => [
    trim([
        trip.meta.title,
        trip.meta.destination,
        trip.meta.dateFrom,
        trip.meta.dateTo,
        trip.meta.travelers === 1 ? "" : trip.meta.travelers,
        Math.max(0, STATUSES.indexOf(trip.meta.status)),
        trip.meta.rating,
    ]),

    trip.stops.map((x) => {
        const subtypes = getSubtypes(x.type)?.map((s) => s.value) ?? [];
        const subIdx = subtypes.indexOf(x.subtype);

        return trim([
            x.day,
            Math.max(0, STOP_TYPES.indexOf(x.type)),
            subIdx >= 0 ? subIdx : x.subtype, // custom subtypes travel as text
            x.time,
            x.name,
            x.address,
            x.toMap,
            x.details,
            x.link,
            x.budget,
            x.duration,
            x.travelNext,
            x.notes,
            x.group || "",     // alternatives: 0 travels as nothing
            x.chosen ? 1 : "",
        ]);
    }),

    trip.checklist.map((x) => trim([x.text, x.checked ? 1 : 0, x.category])),

    trip.notes.map((x) => trim([x.title, x.body, x.pin ? 1 : 0])),
];

const unpackV2 = (data: unknown): Trip | null => {
    if (!Array.isArray(data)) return null;

    const [m = [], s = [], c = [], n = []] = data as unknown[][][];
    const meta = (m as unknown[]) ?? [];

    return {
        id: 0, // assigned by the importer

        meta: {
            title: str(meta[0]),
            destination: str(meta[1]),
            dateFrom: str(meta[2]),
            dateTo: str(meta[3]),
            travelers: typeof meta[4] === "number" ? meta[4] : 1,
            rating: typeof meta[6] === "number" ? meta[6] : null,
            status: STATUSES[meta[5] as number] ?? "planning",
        },

        stops: (s ?? []).map((x, i) => {
            const type = STOP_TYPES[x[1] as number] ?? "place";
            const sub = x[2];
            const subtype =
                typeof sub === "number"
                    ? getSubtypes(type)?.[sub]?.value ?? ""
                    : str(sub);

            return {
                id: i + 1,
                day: typeof x[0] === "number" ? x[0] : 0,
                type,
                subtype,
                time: str(x[3]),
                name: str(x[4]),
                address: str(x[5]),
                toMap: str(x[6]),
                details: str(x[7]),
                link: str(x[8]),
                budget: str(x[9]),
                duration: str(x[10]),
                travelNext: str(x[11]),
                notes: str(x[12]),
                group: typeof x[13] === "number" ? x[13] : 0,
                chosen: x[14] === 1,
            };
        }),

        checklist: (c ?? []).map((x, i) => ({
            id: i + 1,
            text: str(x[0]),
            checked: x[1] === 1,
            category: str(x[2]),
        })),

        notes: (n ?? []).map((x, i) => ({
            id: i + 1,
            title: str(x[0]),
            body: str(x[1]),
            pin: x[2] === 1,
        })),
    };
};

// ─── deflate-raw + base64url ─────────────────────────────────────────────────

const canDeflate = () =>
    typeof CompressionStream !== "undefined" && typeof DecompressionStream !== "undefined";

async function pipeBytes(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
    const out = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(out).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
    const b64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
}

// ─── v1 (legacy) ─────────────────────────────────────────────────────────────

const packV1 = (trip: Trip) => ({
    i: trip.id,
    m: {
        t: trip.meta.title,
        d: trip.meta.destination,
        f: trip.meta.dateFrom,
        to: trip.meta.dateTo,
        tr: trip.meta.travelers,
        r: trip.meta.rating,
        s: trip.meta.status,
    },
    s: trip.stops.map((x) => ({
        i: x.id,
        d: x.day,
        t: x.type,
        st: x.subtype,
        ti: x.time,
        n: x.name,
        a: x.address,
        tm: x.toMap,
        de: x.details,
        l: x.link,
        b: x.budget,
        du: x.duration,
        tn: x.travelNext,
        no: x.notes,
    })),
    c: trip.checklist.map((x) => ({ i: x.id, t: x.text, ch: x.checked ? 1 : 0, ca: x.category })),
    n: trip.notes.map((x) => ({ i: x.id, t: x.title, b: x.body, p: x.pin ? 1 : 0 })),
});

const unpackV1 = (data: any): Trip => ({
    id: data.i ?? 0,
    meta: {
        title: data.m?.t ?? "",
        destination: data.m?.d ?? "",
        dateFrom: data.m?.f ?? "",
        dateTo: data.m?.to ?? "",
        travelers: data.m?.tr ?? 1,
        rating: data.m?.r ?? null,
        status: data.m?.s ?? "planning",
    },
    stops:
        data.s?.map((x: any) => ({
            id: x.i,
            day: x.d,
            type: x.t,
            subtype: x.st,
            time: x.ti,
            name: x.n,
            address: x.a ?? "",
            toMap: x.tm ?? "",
            details: x.de,
            link: x.l,
            budget: x.b,
            duration: x.du,
            travelNext: x.tn,
            notes: x.no,
            group: 0,
            chosen: false,
        })) ?? [],
    checklist:
        data.c?.map((x: any) => ({ id: x.i, text: x.t, checked: !!x.ch, category: x.ca })) ?? [],
    notes: data.n?.map((x: any) => ({ id: x.i, title: x.t, body: x.b, pin: !!x.p })) ?? [],
});

// ─── Public API ──────────────────────────────────────────────────────────────

export const encodeTrip = async (trip: Trip): Promise<string> => {
    if (!canDeflate()) {
        return LZString.compressToEncodedURIComponent(JSON.stringify(packV1(trip)));
    }

    const json = new TextEncoder().encode(JSON.stringify(packV2(trip)));
    const deflated = await pipeBytes(json, new CompressionStream("deflate-raw"));

    return V2_PREFIX + toBase64Url(deflated);
};

export const decodeTrip = async (value: string): Promise<Trip | null> => {
    try {
        if (value.startsWith(V2_PREFIX)) {
            if (!canDeflate()) return null;

            const bytes = fromBase64Url(value.slice(V2_PREFIX.length));
            const json = await pipeBytes(bytes, new DecompressionStream("deflate-raw"));

            return unpackV2(JSON.parse(new TextDecoder().decode(json)));
        }

        const json = LZString.decompressFromEncodedURIComponent(value);
        if (!json) return null;

        return unpackV1(JSON.parse(json));
    } catch {
        return null;
    }
};

export const createTripShareUrl = async (trip: Trip): Promise<string> =>
    `${window.location.origin}/trip/shared#trip=${await encodeTrip(trip)}`;

/**
 * Reads the shared-trip payload from a location: the "#trip=" fragment
 * (current links) or the "?trip=" query (links made before the switch).
 */
export const readSharedPayload = (hash: string, search: string): string | null => {
    if (hash.startsWith("#trip=")) return hash.slice("#trip=".length) || null;

    return new URLSearchParams(search).get("trip");
};
