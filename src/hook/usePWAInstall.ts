import { useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iPhone/iPad: no install prompt; the app is installed via Share → Add to Home Screen. */
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Set once the app has been installed from this browser, so install offers stay hidden. */
export const INSTALLED_KEY = "ynt_app_installed";

const markInstalled = () => {
  try {
    localStorage.setItem(INSTALLED_KEY, "true");
  } catch {
    /* storage blocked: nothing to remember */
  }
};

/*
 * Install state lives at module level, not in each component: the browser
 * fires "beforeinstallprompt" once per page load, often before any banner
 * mounts. Listening here (when the bundle loads) keeps the event for every
 * page the visitor moves to, instead of losing it with the first component.
 */
type InstallState = { installEvent: BeforeInstallPromptEvent | null; isInstalled: boolean };

let state: InstallState = { installEvent: null, isInstalled: isStandalone() };
const listeners = new Set<() => void>();

const setState = (next: Partial<InstallState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = () => state;

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  setState({ installEvent: e as BeforeInstallPromptEvent });
});

window.addEventListener("appinstalled", () => {
  markInstalled();
  setState({ installEvent: null, isInstalled: true });
});

const install = async () => {
  const { installEvent } = state;
  if (!installEvent) return;
  await installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  if (outcome === "accepted") {
    markInstalled();
    setState({ installEvent: null, isInstalled: true });
  } else {
    // A prompt event can be used only once.
    setState({ installEvent: null });
  }
};

const usePWAInstall = () => {
  const { installEvent, isInstalled } = useSyncExternalStore(subscribe, getSnapshot);

  return {
    canInstall: !!installEvent,
    /** True on iOS when the app isn't installed yet: show manual instructions. */
    needsManualInstall: !isInstalled && !installEvent && isIOS(),
    isInstalled,
    install,
  };
};

export default usePWAInstall;
