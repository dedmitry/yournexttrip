import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import LoadingPage from "@pages/Preloader";
import WelcomeScreen from "@pages/Welcome";
import MyTrips from "@pages/MyTrips/index";

import { checkDBExists } from "@utils/storage";

const LOADING_SEEN_KEY = "trip_planner_loading_seen";

export default function Main() {
    const location = useLocation();
    const navigate = useNavigate();

    // "/?show" opens the Welcome page even when trips already exist.
    // Read once on mount: dropping "?show" later must not re-run the check.
    const [forceWelcome] = useState(() => new URLSearchParams(location.search).has("show"));

    const [state, setState] = useState("loading");
    const [showLoading, setShowLoading] = useState(false);

    useEffect(() => {
        const loadingSeen = localStorage.getItem(LOADING_SEEN_KEY);

        if (!loadingSeen) {
            setShowLoading(true);
        }

        (async () => {
            try {
                const exists = await checkDBExists();
                setState(exists && !forceWelcome ? "app" : "welcome");
            } catch (_) {
                setState("welcome");
            }
        })();
    }, []);

    const handleLoadingComplete = () => {
        localStorage.setItem(LOADING_SEEN_KEY, "true");
        setShowLoading(false);
    };

    if (showLoading) {
        return <LoadingPage onComplete={handleLoadingComplete} />;
    }

    if (state === "welcome") {
        return (
            <WelcomeScreen
                onComplete={() => {
                    setState("app");
                    // Drop "?show", so a reload opens My Trips.
                    if (forceWelcome) navigate("/", { replace: true });
                }}
            />
        );
    }

    return <MyTrips />;
}