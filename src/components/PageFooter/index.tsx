import { memo } from "react";

/** Year the site was first published. Never change it. */
const FIRST_YEAR = 2025;

/** "2025" in the first year, then "2025–2026" and so on: the end year follows the calendar. */
const copyrightYears = () => {
    const now = new Date().getFullYear();
    return now > FIRST_YEAR ? `${FIRST_YEAR}–${now}` : String(FIRST_YEAR);
};

/** Memoized: takes no props, so page edits never need to re-render it. */
export default memo(function SiteFooter() {
    return (
        <footer className="mt-auto border-t border-[#E1E5EC] bg-white">
            <div className="mx-auto flex max-w-[1240px] items-center justify-center px-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))] pt-5 sm:px-6">
                <p className="m-0 text-center text-[13px] text-[#4A5568]">
                    © {copyrightYears()} YourNextTrip, Pro. All rights reserved.
                </p>
            </div>
        </footer>
    );
});
