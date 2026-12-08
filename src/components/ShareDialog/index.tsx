import { useEffect, useMemo, useRef, useState } from "react";
import qrcode from "qrcode-generator";

import { Trip } from "@/types/trip";
import { createTripShareUrl } from "@/utils/tripShare";

/** Dark modules of a QR code as one SVG path, or null if the text is too long for a QR code. */
function qrPath(text: string): { d: string; size: number } | null {
    try {
        const qr = qrcode(0, "L"); // 0 = smallest version that fits; L = most data capacity
        qr.addData(text, "Byte");
        qr.make();

        const size = qr.getModuleCount();
        let d = "";
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
            }
        }
        return { d, size };
    } catch {
        return null; // "code length overflow"
    }
}

const QUIET_ZONE = 4; // modules of white border scanners need

export default function ShareDialog({ trip, onClose }: { trip: Trip; onClose: () => void }) {
    const [url, setUrl] = useState<string | null>(null);
    const [error, setError] = useState(false);
    const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle");
    const copyRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        let cancelled = false;
        createTripShareUrl(trip)
            .then((u) => !cancelled && setUrl(u))
            .catch((err) => {
                console.error(err);
                if (!cancelled) setError(true);
            });
        return () => { cancelled = true; };
    }, [trip]);

    useEffect(() => {
        if (url) copyRef.current?.focus();
    }, [url]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const qr = useMemo(() => (url ? qrPath(url) : null), [url]);

    const copy = async () => {
        if (!url) return;
        try {
            await navigator.clipboard.writeText(url);
            setCopied("done");
        } catch {
            setCopied("failed");
        }
    };

    const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

    const nativeShare = async () => {
        if (!url) return;
        try {
            await navigator.share({ title: trip.meta.title, url });
        } catch {
            // Cancelled by the user; nothing to do.
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(17,24,39,.38)] p-4 backdrop-blur-[2px]"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="share-dialog-title"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[380px] rounded-[20px] bg-white p-5 shadow-[0_24px_60px_rgba(17,24,39,.3)] sm:p-6"
            >
                <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <h2 id="share-dialog-title" className="m-0 text-xl font-extrabold tracking-[-0.02em] text-[#111827]">
                            Share trip
                        </h2>
                        <p className="m-0 mt-1 truncate text-sm text-[#4A5568]">{trip.meta.title}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        className="-mr-2 -mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#4A5568] hover:bg-[#F4F6FA] hover:text-[#111827]"
                    >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="h-5 w-5">
                            <path d="M6 6l12 12M18 6L6 18" />
                        </svg>
                    </button>
                </div>

                {error ? (
                    <p className="m-0 py-8 text-center text-sm text-[#B42318]">The share link couldn’t be created.</p>
                ) : !url ? (
                    <p className="m-0 py-8 text-center text-sm text-[#4A5568]">Creating link…</p>
                ) : (
                    <>
                        {qr ? (
                            <figure className="m-0 mb-4">
                                <svg
                                    role="img"
                                    aria-label="QR code for the share link"
                                    viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${qr.size + QUIET_ZONE * 2} ${qr.size + QUIET_ZONE * 2}`}
                                    shapeRendering="crispEdges"
                                    className="mx-auto block aspect-square w-full max-w-[300px] rounded-xl bg-white"
                                >
                                    <rect x={-QUIET_ZONE} y={-QUIET_ZONE} width={qr.size + QUIET_ZONE * 2} height={qr.size + QUIET_ZONE * 2} fill="#fff" />
                                    <path d={qr.d} fill="#111827" />
                                </svg>
                                <figcaption className="mt-2 text-center text-[13px] text-[#4A5568]">
                                    Scan with a phone camera to open this trip there.
                                </figcaption>
                            </figure>
                        ) : (
                            <p className="m-0 mb-4 rounded-xl bg-[#F4F6FA] p-3 text-center text-sm text-[#4A5568]">
                                This trip is too large for a QR code. Copy the link instead.
                            </p>
                        )}

                        <label htmlFor="share-dialog-url" className="sr-only">Share link</label>
                        <input
                            id="share-dialog-url"
                            readOnly
                            value={url}
                            onFocus={(e) => e.currentTarget.select()}
                            className="mb-3 w-full truncate rounded-xl border border-[#E1E5EC] bg-[#F4F6FA] px-3 py-2.5 text-[13px] text-[#4A5568] outline-none focus:border-[#111827]"
                        />

                        <div className="flex gap-2">
                            <button
                                ref={copyRef}
                                type="button"
                                onClick={copy}
                                className="inline-flex h-11 flex-1 items-center justify-center rounded-[12px] bg-[#111827] px-4 text-[15px] font-bold text-white hover:bg-[#1F2937]"
                            >
                                {copied === "done" ? "Link copied ✓" : "Copy link"}
                            </button>
                            {canNativeShare && (
                                <button
                                    type="button"
                                    onClick={nativeShare}
                                    className="inline-flex h-11 items-center justify-center rounded-[12px] border border-[#E1E5EC] px-4 text-[15px] font-bold text-[#111827] hover:bg-[#F4F6FA]"
                                >
                                    Share…
                                </button>
                            )}
                        </div>

                        {copied === "failed" && (
                            <p role="alert" className="m-0 mt-2 text-[13px] text-[#B42318]">
                                Couldn’t copy automatically. Select the link above and copy it.
                            </p>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
