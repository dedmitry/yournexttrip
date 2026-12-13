import { useMemo } from "react";

import { Trip } from "@/types/trip";
import { detectTripCountries, countryFlag, countryName } from "@/utils/detectCountry";

/**
 * Flags of the countries recognised in a trip (title, stop names and addresses).
 * Renders nothing when no country is found.
 */
export default function CountryFlags({
    trip,
    size = "sm",
}: {
    trip: Trip;
    size?: "sm" | "lg";
}) {
    const codes = useMemo(
        () => detectTripCountries(trip),
        // Only the parts detection reads.
        [trip.meta.title, trip.meta.destination, trip.stops]
    );

    if (codes.length === 0) return null;

    const names = codes.map(countryName);

    return (
        <span
            role="img"
            aria-label={`Country: ${names.join(", ")}`}
            title={names.join(", ")}
            className={`inline-flex shrink-0 items-center gap-1 leading-none ${size === "lg" ? "text-[28px] sm:text-[34px]" : "text-[22px] sm:text-2xl"}`}
        >
            {codes.map((code) => (
                <span key={code} aria-hidden="true">{countryFlag(code)}</span>
            ))}
        </span>
    );
}
