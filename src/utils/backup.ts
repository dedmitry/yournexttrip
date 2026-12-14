import { Trip, TripStatus, StopType, initialTripStop } from "@/types/trip";
import { getAllTrips, getTrip, saveTrip } from "@/utils/storage";
import { localISODate } from "@/utils/tripSummary";

/*
 * Backup file format:
 *   { app: "yournexttrip", version: 1, exportedAt: ISO string, trips: Trip[] }
 * Trips are stored exactly as in IndexedDB. Import also accepts a bare Trip[].
 */

const APP_ID = "yournexttrip";
const FORMAT_VERSION = 1;

const STATUSES: TripStatus[] = ["planning", "ongoing", "completed"];
const STOP_TYPES: StopType[] = ["transit", "stay", "place", "food"];

export class BackupError extends Error {}

// ─── Export ──────────────────────────────────────────────────────────────────

/** Downloads every trip as a JSON file. Returns how many trips were exported. */
export async function exportBackup(): Promise<number> {
    const trips = await getAllTrips();

    const file = JSON.stringify(
        { app: APP_ID, version: FORMAT_VERSION, exportedAt: new Date().toISOString(), trips },
        null,
        2
    );

    const url = URL.createObjectURL(new Blob([file], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `yournexttrip-backup-${localISODate()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    return trips.length;
}

// ─── Import ──────────────────────────────────────────────────────────────────

const obj = (v: unknown): Record<string, unknown> =>
    v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback: number): number =>
    typeof v === "number" && Number.isFinite(v) ? v : fallback;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Rebuilds a trip from untrusted JSON, filling any missing field with its default. */
function normalizeTrip(raw: unknown): Trip | null {
    const t = obj(raw);
    const id = num(t.id, NaN);
    if (!Number.isFinite(id)) return null;

    const m = obj(t.meta);
    const status = str(m.status) as TripStatus;

    return {
        id,
        meta: {
            title: str(m.title),
            destination: str(m.destination),
            dateFrom: str(m.dateFrom),
            dateTo: str(m.dateTo),
            travelers: num(m.travelers, 1),
            rating: typeof m.rating === "number" ? m.rating : null,
            status: STATUSES.includes(status) ? status : "planning",
        },
        stops: list(t.stops).map((rawStop, i) => {
            const s = obj(rawStop);
            const type = str(s.type) as StopType;
            return {
                ...initialTripStop,
                id: num(s.id, i + 1),
                day: num(s.day, 1),
                type: STOP_TYPES.includes(type) ? type : "place",
                subtype: str(s.subtype),
                time: str(s.time),
                name: str(s.name),
                address: str(s.address),
                toMap: str(s.toMap),
                details: str(s.details),
                link: str(s.link),
                budget: str(s.budget),
                duration: str(s.duration),
                travelNext: str(s.travelNext),
                notes: str(s.notes),
                group: num(s.group, 0),
                chosen: s.chosen === true,
            };
        }),
        checklist: list(t.checklist).map((rawItem, i) => {
            const c = obj(rawItem);
            return { id: num(c.id, i + 1), text: str(c.text), checked: c.checked === true, category: str(c.category) };
        }),
        notes: list(t.notes).map((rawNote, i) => {
            const n = obj(rawNote);
            return { id: num(n.id, i + 1), title: str(n.title), body: str(n.body), pin: n.pin === true };
        }),
    };
}

/** Parses a backup file's text. Throws BackupError with a user-facing message. */
export function parseBackup(text: string): Trip[] {
    let data: unknown;
    try {
        data = JSON.parse(text);
    } catch {
        throw new BackupError("This file isn’t a YourNextTrip backup.");
    }

    const wrapper = obj(data);
    const rawTrips = Array.isArray(data) ? data : wrapper.app === APP_ID ? wrapper.trips : null;

    if (!Array.isArray(rawTrips)) {
        throw new BackupError("This file isn’t a YourNextTrip backup.");
    }
    if (typeof wrapper.version === "number" && wrapper.version > FORMAT_VERSION) {
        throw new BackupError("This backup was made by a newer version of the app. Update the app and try again.");
    }

    const trips = rawTrips.map(normalizeTrip).filter((t): t is Trip => t !== null);
    if (rawTrips.length > 0 && trips.length === 0) {
        throw new BackupError("No trips could be read from this backup.");
    }
    return trips;
}

/**
 * Saves trips from a backup. Trips whose id is already on this device are
 * skipped, so restoring an old backup never overwrites newer edits.
 */
export async function importBackup(file: File): Promise<{ added: Trip[]; skipped: number }> {
    const trips = parseBackup(await file.text());
    const added: Trip[] = [];
    let skipped = 0;

    for (const trip of trips) {
        if (await getTrip(trip.id)) {
            skipped++;
            continue;
        }
        await saveTrip(trip);
        added.push(trip);
    }

    return { added, skipped };
}
