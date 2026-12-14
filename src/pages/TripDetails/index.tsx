import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useLocation, useNavigate, Link } from "react-router-dom";

import Header from "@/components/PageHeader";
import Footer from "@/components/PageFooter";
import NewTripModal from "@/components/ModalNewTrip";
import { useToast } from "@/components/ToastMessage"
import ShareDialog from "@/components/ShareDialog";
import InstallBanner from "@/components/InstallBanner";
import usePageMeta from "@/hook/usePageMeta";
import SectionSummary from "./section-summary";
import SectionPlanner from "./tab-planner";
import ChecklistTab from "./tab-checklist";
import NotesTab from "./tab-notes";

import { Trip, TripStop, TripTab, CheckItem, Note } from "@/types/trip";

import { getTrip, editTrip, saveTrip, deleteTrip } from "@/utils/storage";
import { decodeTrip, readSharedPayload } from "@/utils/tripShare";

type LoadState = "loading" | "ready" | "notFound" | "invalidLink";

/*
 * In-flight imports by share payload, kept outside the component so React
 * StrictMode's double-run of effects joins the running import instead of
 * saving the trip twice. Entries are dropped once the import settles.
 */
const sharedImports = new Map<string, Promise<Trip | null>>();

function importSharedTrip(payload: string): Promise<Trip | null> {
    let pending = sharedImports.get(payload);

    if (!pending) {
        pending = decodeTrip(payload).then(async (decoded) => {
            if (!decoded) return null;

            const imported: Trip = {
                ...decoded,
                id: Date.now(),
                meta: { ...decoded.meta, title: decoded.meta.title + " (shared)" },
            };

            await saveTrip(imported);
            return imported;
        }).finally(() => sharedImports.delete(payload));
        sharedImports.set(payload, pending);
    }

    return pending;
}


export default function TripDetail() {
    const { id } = useParams();

    const location = useLocation();
    const navigate = useNavigate();

    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [status, setStatus] = useState<LoadState>("loading");
    const [trip, setTrip] = useState<Trip | null>(null);
    const [activeTab, setActiveTab] = useState<TripTab>("plan");

    const [showModal, setShowModal]   = useState(false); 
    const [showShare, setShowShare]   = useState(false);
    const [showToast, , toastNode] = useToast();

    // Shared trip in the URL: "#trip=" (current) or "?trip=" (older links)
    const shared = readSharedPayload(location.hash, location.search);

    // Trip pages show this visitor's own data, so they stay out of search results.
    usePageMeta({
        title:
            status === "ready" && trip ? trip.meta.title || "Untitled trip" :
            status === "notFound" ? "Trip not found" :
            status === "invalidLink" ? "Broken share link" :
            "Loading trip",
        noindex: true,
    });

    // Load the trip: from a share link, or from the DB by id
    useEffect(() => {
        let cancelled = false;
        setStatus("loading");

        if (shared) {
            importSharedTrip(shared)
                .then((imported) => {
                    if (cancelled) return;

                    if (!imported) {
                        setStatus("invalidLink");
                        return;
                    }

                    navigate(`/trip/${imported.id}`, { replace: true });
                })
                .catch((err) => {
                    console.error(err);
                    if (!cancelled) setStatus("invalidLink");
                });

            return () => { cancelled = true; };
        }

        const tripId = Number(id);

        if (!id || !Number.isFinite(tripId)) {
            setStatus("notFound");
            return;
        }

        getTrip(tripId)
            .then((savedTrip) => {
                if (cancelled) return;
                setTrip(savedTrip ?? null);
                setStatus(savedTrip ? "ready" : "notFound");
            })
            .catch((err) => {
                console.error(err);
                if (!cancelled) setStatus("notFound");
            });

        return () => { cancelled = true; };
    }, [id, shared, navigate]);


    // Debounced autosave — only for a trip that was actually loaded
    useEffect(() => {
        if (status !== "ready" || !trip) return;

        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
        }

        saveTimeout.current = setTimeout(() => {
            saveTimeout.current = null;
            saveTrip(trip);
        }, 600);

        return () => {
            if (saveTimeout.current) {
                clearTimeout(saveTimeout.current);
            }
        };
    }, [trip, status]);

    /** Cancels a pending autosave, optionally writing the current trip now. */
    const flushSave = async (write: boolean) => {
        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
            saveTimeout.current = null;
            if (write && trip) await saveTrip(trip);
        }
    };

    // Generic updater
    const updateTrip = useCallback((updates: Partial<Trip>) => {
        setTrip((prev) => (prev ? { ...prev, ...updates } : prev));
    }, []);

    const updateStops = useCallback(
        (stops: TripStop[]) => updateTrip({ stops }),
        [updateTrip]
    );

    const updateChecklist = useCallback(
        (checklist: CheckItem[]) => updateTrip({ checklist }),
        [updateTrip]
    );

    const updateNotes = useCallback(
        (notes: Note[]) => updateTrip({ notes }),
        [updateTrip]
    );


    const handleDuplicateTrip = async (source: Trip) => {
        // Write any unsaved edits to the original before switching to the copy.
        await flushSave(true);

        const copy: Trip = { 
            ...source, 
            id: Date.now(), 
            meta: { 
                ...source.meta, 
                title: source.meta.title + " (copy)",
                status: "planning",
            },
        };
        await saveTrip(copy);
        setTrip(copy);

        showToast(`“${copy.meta.title}” created`);

        navigate(`/trip/${copy.id}`, {
            replace: true,
        });
    };

    const handleShareTrip = () => {
        setShowShare(true);
    };

    const changeTrip = async (trip: Trip) => {
        await editTrip(trip.id, trip);
        setTrip(trip);
        showToast(`“${trip.meta.title}” changed`);
    };

    const handleEditTrip = async (trip: Trip) => {
        setTrip(trip)
        setShowModal(true)
    };

    const handleDeleteTrip = async (tripId: number) => {
        if (!trip) return;

        // A pending autosave would otherwise re-create the trip after deletion.
        await flushSave(false);
        await deleteTrip(tripId);

        // My Trips shows the "deleted" toast with Undo.
        navigate(`/`, { state: { deletedTrip: trip } });
    };

    const handleRateTrip = async (rating: number) => {
        setTrip((prev) => (prev ? { ...prev, meta: { ...prev.meta, rating } } : prev));
    };



    if (status === "loading") {
        return (
            <div style={{ padding: "80px 24px", textAlign: "center", color: "#888" }}>
                Loading trip…
            </div>
        );
    }

    if (status !== "ready" || !trip) {
        return (
            <div style={{ padding: "80px 24px", textAlign: "center", color: "#888" }}>
                <p style={{ margin: "0 0 16px" }}>
                    {status === "invalidLink"
                        ? "This share link is broken or incomplete. Ask for the link to be sent again."
                        : "Trip not found. It may have been deleted."}
                </p>
                <Link to="/" style={{ color: "#111827", fontWeight: 700 }}>
                    Back to my trips
                </Link>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen supports-[min-height:100dvh]:min-h-[100dvh] flex-col bg-[#F4F6FA] font-['Schibsted_Grotesk',_'Segoe_UI',_system-ui,_sans-serif] text-[#111827] antialiased">
            <Header />

            <div className="mx-auto w-full max-w-[1240px] px-3 pt-3 empty:hidden sm:px-6 sm:pt-5">
                <InstallBanner />
            </div>

            <SectionSummary 
                trip={trip}
                activeTab={activeTab} 
                onTabChange={setActiveTab} 
                onDuplicate={handleDuplicateTrip} 
                onShareTrip={handleShareTrip}
                onEdit={handleEditTrip}
                onDelete={handleDeleteTrip}
                onRate={handleRateTrip}
            />

            {activeTab === "plan" &&
            <SectionPlanner 
                meta={trip.meta}
                stops={trip.stops}
                updateStops={updateStops}
            />
            }
            {activeTab === "checklist" && 
            <ChecklistTab 
                checklist={trip.checklist}
                updateChecklist={updateChecklist}
            />
            }
            {activeTab === "notes" && 
            <NotesTab 
                noteslist={trip.notes}
                updateNotes={updateNotes}
            />
            }

            <Footer />

            {showModal && (
            <NewTripModal 
                trip={trip}
                onSave={changeTrip} 
                onEdit={changeTrip}
                onClose={() => setShowModal(false)} 
            />
            )}

            {showShare && <ShareDialog trip={trip} onClose={() => setShowShare(false)} />}

            {toastNode}
        </div>
    );
}