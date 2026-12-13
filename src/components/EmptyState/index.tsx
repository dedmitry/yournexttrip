import type { ComponentType } from "react";

import {
    IconCalendar,
    IconWallet,
    IconCheck,
    IconNote,
    IconShare,
    IconLock,
    type IconProps,
} from "@/components/Icons";

type Feature = {
    icon: ComponentType<IconProps>;
    title: string;
    text: string;
    color: string;
    bg: string;
};

/** What a trip in this app can hold, and how it helps. Keep in step with the real features. */
const FEATURES: Feature[] = [
    {
        icon: IconCalendar,
        title: "Plan day by day",
        text: "Trains, hotels, sights and food, with a time for every stop.",
        color: "#2F5BD3",
        bg: "#E8EEFC",
    },
    {
        icon: IconWallet,
        title: "Know your budget",
        text: "Add a cost to each stop and watch the trip total add up.",
        color: "#B45309",
        bg: "#FDF0E1",
    },
    {
        icon: IconCheck,
        title: "Pack with a checklist",
        text: "Group items by category and tick them off as you pack.",
        color: "#0E6E66",
        bg: "#E3F2EF",
    },
    {
        icon: IconNote,
        title: "Keep notes in one place",
        text: "Save bookings and ideas, and pin the ones you need most.",
        color: "#7A3FC4",
        bg: "#F1EAFB",
    },
    {
        icon: IconShare,
        title: "Share with one link",
        text: "Send the trip as a link or QR code. Friends get a copy.",
        color: "#C2416B",
        bg: "#FCE8EF",
    },
    {
        icon: IconLock,
        title: "Private and offline",
        text: "No account needed. Trips stay on your device, even offline.",
        color: "#374151",
        bg: "#EEF0F4",
    },
];

export default function EmptyState({
    onNew,
    onRestore,
}: {
    onNew: () => void;
    onRestore?: () => void;
}) {
    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-10 py-6 sm:gap-14 sm:py-12">
            {/* Hero: title, message, action */}
            <div className="flex max-w-[560px] flex-col items-center text-center">
                <h1 className="m-0 text-[28px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#111827] sm:text-[40px]">
                    Your next great adventure is waiting.&nbsp;✨
                </h1>
                <p className="m-0 mt-3 max-w-[440px] text-[15px] leading-[1.65] text-[#6B7280] sm:mt-4 sm:text-[17px]">
                    Every journey starts with a single plan — make yours
                    unforgettable, one stop at a time.
                </p>

                <button 
                    onClick={onNew}
                    className="
                        mt-7 sm:mt-8
                        inline-flex h-[54px] w-full min-w-[240px] sm:w-auto 
                        items-center justify-center gap-2 
                        rounded-[14px] 
                        bg-[linear-gradient(135deg,#BD75C0_0%,#FF7E8A_50%,#FFA17A_100%)] 
                        border-0 
                        px-8 py-[13px] 
                        text-[16px] font-extrabold text-white [text-shadow:0_1px_2px_rgba(60,30,80,.4)] shadow-[0_8px_22px_rgba(255,126,138,.38)] transition hover:-translate-y-px hover:shadow-[0_12px_28px_rgba(255,126,138,.45)] cursor-pointer
                    "
                >+ Plan a new trip</button>

                {onRestore && (
                    <p className="m-0 mt-4 text-[14px] text-[#6B7280]">
                        New device?{" "}
                        <button
                            type="button"
                            onClick={onRestore}
                            className="cursor-pointer border-0 bg-transparent p-0 font-bold text-[#1D5FD6] underline-offset-2 hover:underline"
                        >
                            Restore from a backup
                        </button>
                    </p>
                )}
            </div>

            {/* What you can do */}
            <ul
                aria-label="What you can do"
                className="m-0 grid w-full max-w-[1040px] list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-5"
            >
                {FEATURES.map(({ icon: Icon, title, text, color, bg }) => (
                    <li
                        key={title}
                        className="flex gap-3.5 rounded-[18px] bg-white p-4 text-left shadow-[0_0_0_1px_#E1E5EC,0_8px_24px_rgba(17,24,39,.05)] sm:p-5"
                    >
                        <span
                            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
                            style={{ background: bg, color }}
                        >
                            <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                            <h2 className="m-0 mb-1 text-[16px] font-extrabold tracking-[-0.01em] text-[#111827]">
                                {title}
                            </h2>
                            <p className="m-0 line-clamp-2 text-[14px] leading-[1.6] text-[#6B7280]">
                                {text}
                            </p>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}
