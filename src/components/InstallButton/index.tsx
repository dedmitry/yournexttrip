import { useEffect, useRef, useState } from "react";

import usePWAInstall from "@/hook/usePWAInstall";

const buttonClass =
  "inline-flex h-10 shrink-0 items-center whitespace-nowrap gap-1.5 rounded-[12px] border border-[#E1E5EC] bg-white px-3.5 text-sm font-bold text-[#111827] transition hover:border-[#111827] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#0E6E66]";

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-4 w-4">
    <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
  </svg>
);

/**
 * "Install app": the browser's install prompt where there is one (Chrome,
 * Edge, Android), step-by-step instructions on iPhone/iPad, and nothing
 * once the app is installed or the browser can't install it.
 */
export default function InstallButton() {
  const { canInstall, needsManualInstall, install } = usePWAInstall();
  const [tipOpen, setTipOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tipOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setTipOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setTipOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [tipOpen]);

  if (canInstall) {
    return (
      <button type="button" onClick={install} className={buttonClass}>
        <DownloadIcon />
        <span className="sm:hidden">Install</span>
        <span className="hidden sm:inline">Install app</span>
      </button>
    );
  }

  if (!needsManualInstall) return null;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-expanded={tipOpen}
        aria-controls="install-tip"
        onClick={() => setTipOpen((o) => !o)}
        className={buttonClass}
      >
        <DownloadIcon />
        <span className="sm:hidden">Install</span>
        <span className="hidden sm:inline">Install app</span>
      </button>
      {tipOpen && (
        <div
          id="install-tip"
          role="dialog"
          aria-label="How to install"
          className="absolute right-0 top-12 z-30 w-[260px] rounded-2xl bg-white p-4 text-sm leading-relaxed text-[#111827] shadow-[0_0_0_1px_#E1E5EC,0_18px_40px_rgba(17,24,39,.16)]"
        >
          <p className="m-0 mb-2 font-bold">Add YourNextTrip to your Home Screen</p>
          <ol className="m-0 list-decimal pl-5 text-[#4A5568]">
            <li>Tap the <strong className="text-[#111827]">Share</strong> button in Safari’s toolbar.</li>
            <li>Choose <strong className="text-[#111827]">Add to Home Screen</strong>.</li>
            <li>Tap <strong className="text-[#111827]">Add</strong>.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
