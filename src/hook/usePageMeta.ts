import { useEffect } from "react";

const SITE = "YourNextTrip";

function robotsTag(): HTMLMetaElement {
    let tag = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!tag) {
        tag = document.createElement("meta");
        tag.name = "robots";
        document.head.appendChild(tag);
    }
    return tag;
}

/**
 * Sets the tab title ("<title> – YourNextTrip") and, with `noindex`, asks
 * search engines not to index the page. Both are restored on unmount, so the
 * start page keeps the title and robots tag from public/index.html.
 */
export default function usePageMeta({ title, noindex = false }: { title?: string; noindex?: boolean }) {
    useEffect(() => {
        const prevTitle = document.title;
        if (title) document.title = `${title} – ${SITE}`;
        return () => { document.title = prevTitle; };
    }, [title]);

    useEffect(() => {
        if (!noindex) return;
        const tag = robotsTag();
        const prev = tag.content;
        tag.content = "noindex, nofollow";
        return () => { tag.content = prev; };
    }, [noindex]);
}
