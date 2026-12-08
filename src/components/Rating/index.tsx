import { useRef, useState } from "react";

import { t } from "@lib/styles";
import { IconStar } from "@/components/Icons";

const STARS = [1, 2, 3, 4, 5];
const starLabel = (n: number) => `${n} ${n === 1 ? "star" : "stars"}`;

/**
 * Star rating.
 * Interactive: a radio group (one Tab stop; arrow keys, Home and End change the rating).
 * Read-only: announced as a single image, e.g. "Rated 3 out of 5".
 * size "sm": small ★ glyphs (trip cards). size "lg": icon stars (trip page header).
 */
export default function StarRating({
    rating,
    onRate,
    interactive,
    label = "Trip rating",
    size = "sm",
}: {
    rating?: number;
    onRate?: (rating: number) => void;
    interactive?: boolean;
    /** Accessible name of the group; make it unique when several ratings are on one page. */
    label?: string;
    size?: "sm" | "lg";
}) {
    const [hovered, setHovered] = useState<number | null>(null);
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);
    const current = rating ?? 0;
    const active = hovered ?? current;

    const lg = size === "lg";

    const starStyle = (star: number) => ({
        fontSize: 16,
        color: star <= active ? (lg ? "#E0A100" : "#F5A623") : (lg ? "#C9D0DB" : t.borderMd),
        transition: "color .1s",
        lineHeight: 1,
        display: "block",
    });

    const glyph = (star: number) =>
        lg ? (
            <span aria-hidden="true" style={starStyle(star)}>
                <IconStar className="h-[22px] w-[22px]" />
            </span>
        ) : (
            <span aria-hidden="true" style={starStyle(star)}>★</span>
        );

    if (!interactive) {
        return (
            <div
                role="img"
                aria-label={current ? `Rated ${current} out of 5` : "Not rated yet"}
                style={{ display: "flex", alignItems: "center", gap: 2 }}
            >
                {STARS.map((star) => (
                    <span key={star}>{glyph(star)}</span>
                ))}
            </div>
        );
    }

    const select = (star: number) => {
        onRate?.(star);
        buttons.current[star - 1]?.focus();
    };

    const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, star: number) => {
        const next =
            e.key === "ArrowRight" || e.key === "ArrowUp" ? Math.min(5, star + 1) :
            e.key === "ArrowLeft" || e.key === "ArrowDown" ? Math.max(1, star - 1) :
            e.key === "Home" ? 1 :
            e.key === "End" ? 5 :
            null;
        if (next === null) return;
        e.preventDefault();
        if (next !== star) select(next);
    };

    // Roving tab stop: the selected star, or the first one when there's no rating yet.
    const tabStop = current >= 1 && current <= 5 ? current : 1;

    return (
        <div
            role="radiogroup"
            aria-label={label}
            onMouseLeave={() => setHovered(null)}
            style={{ display: "flex", alignItems: "center", margin: lg ? "0 0 0 -3px" : "-3px 0 -3px -3px" }}
        >
            {STARS.map((star) => (
                <button
                    key={star}
                    ref={(el) => { buttons.current[star - 1] = el; }}
                    type="button"
                    role="radio"
                    aria-checked={current === star}
                    aria-label={starLabel(star)}
                    tabIndex={star === tabStop ? 0 : -1}
                    onClick={() => onRate?.(star)}
                    onKeyDown={(e) => onKeyDown(e, star)}
                    onMouseEnter={() => setHovered(star)}
                    className="cursor-pointer rounded-md border-0 bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0E6E66]"
                    style={lg ? { padding: "3px 0.5px", fontFamily: "inherit" } : { padding: 3, fontFamily: "inherit" }}
                >
                    {glyph(star)}
                </button>
            ))}
        </div>
    );
}
