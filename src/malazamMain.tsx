import "./lib/samsungRedirect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import PullToRefresh from "@/components/PullToRefresh";
import { applyTheme, THEMES, THEME_STORAGE_KEY } from "@/components/ThemePicker";
import { StudyTimerPresenceSync } from "@/hooks/useStudyTimerPresence";
import { safeLocalStorage } from "@/lib/safeStorage";
import MalazamLibrary from "@/pages/MalazamLibrary";
import "./index.css";

const savedTheme = safeLocalStorage.getItem(THEME_STORAGE_KEY);
const theme = THEMES.find(({ id }) => id === savedTheme);
if (savedTheme === "custom") applyTheme("custom");
else if (theme) applyTheme(theme.id);

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <StudyTimerPresenceSync />
    <PullToRefresh />
    <QueryClientProvider client={new QueryClient()}>
      <MalazamLibrary />
    </QueryClientProvider>
  </HelmetProvider>,
);

const initializeNotifications = () => {
  void import("./lib/firebase").then(({ initFirebase }) => initFirebase()).catch(() => undefined);
};

if (document.readyState === "complete") initializeNotifications();
else window.addEventListener("load", initializeNotifications, { once: true });
