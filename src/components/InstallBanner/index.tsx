import { memo, useState } from "react";

import usePWAInstall, { INSTALLED_KEY } from "@/hook/usePWAInstall";

/** Set when the visitor closes the banner: it then stays hidden for good. */
const DISMISSED_KEY = "ynt_install_banner_dismissed";

const readFlag = (key: string) => {
  try {
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
};

/**
 * "Install the app" notice for My Trips and the trip page.
 * Shown only while the app can be installed (browser prompt, or manual steps
 * on iPhone/iPad), has not been installed from this browser, and the visitor
 * hasn't closed it. Memoized: its pages re-render on every edit, but the
 * banner only needs to when install state changes.
 */
export default memo(function InstallBanner({ className = "" }: { className?: string }) {
  const { canInstall, needsManualInstall, isInstalled, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => readFlag(DISMISSED_KEY) || readFlag(INSTALLED_KEY));

  if (dismissed || isInstalled || (!canInstall && !needsManualInstall)) return null;

  const close = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, "true");
    } catch {
      /* storage blocked: hide for this visit only */
    }
    setDismissed(true);
  };

  return (
    <section
      aria-label="Install the app"
      className={`relative flex flex-col gap-3 rounded-[20px] bg-white p-4 shadow-[0_0_0_1px_#E1E5EC,0_12px_32px_rgba(17,24,39,.06)] sm:flex-row sm:items-center sm:gap-4 sm:rounded-3xl sm:py-4 sm:pl-5 sm:pr-14 ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 pr-8 sm:items-center sm:pr-0">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[linear-gradient(135deg,#7B6CF6_0%,#FF7E8A_50%,#FFC46B_100%)] text-white"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="m-0 text-[15px] font-bold leading-snug text-[#111827]">Install YourNextTrip</p>
          <p className="m-0 mt-0.5 text-sm leading-snug text-[#4A5568]">
            {canInstall ? (
              "Open your trips in one tap from your home screen, even offline."
            ) : (
              <>
                In Safari, tap <strong className="text-[#111827]">Share</strong>, then{" "}
                <strong className="text-[#111827]">Add to Home Screen</strong>.
              </>
            )}
          </p>
        </div>
      </div>

      {canInstall && (
        <button
          type="button"
          onClick={install}
          className="inline-flex h-11 w-full shrink-0 items-center justify-center rounded-[12px] bg-[#111827] px-4 sm:h-10 sm:w-auto text-sm font-bold text-white transition hover:bg-[#2F3A4D] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#0E6E66]"
        >
          Install app
        </button>
      )}

      <button
        type="button"
        onClick={close}
        aria-label="Close install notice"
        className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-[10px] text-[#6B7280] transition hover:bg-[#F4F6FA] hover:text-[#111827] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#0E6E66] sm:top-1/2 sm:-translate-y-1/2"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className="h-4 w-4">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </section>
  );
});
