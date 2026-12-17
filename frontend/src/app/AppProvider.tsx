import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ToastStack, type ToastMessage } from "../components/ToastStack";
import type { ApiError, CampaignSummary, CurrentUserView, HealthCheckResponse } from "../types/api";
import { api, normalizeApiError } from "./api";

export interface AppContextValue {
  bootStatus: "loading" | "ready" | "error";
  bootError: ApiError | null;
  health: HealthCheckResponse | null;
  currentUser: CurrentUserView | null;
  campaigns: CampaignSummary[];
  refreshBootstrap: () => Promise<void>;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [bootStatus, setBootStatus] = useState<"loading" | "ready" | "error">("loading");
  const [bootError, setBootError] = useState<ApiError | null>(null);
  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUserView | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignSummary[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const existingTimer = toastTimersRef.current.get(id);
    if (existingTimer !== undefined) {
      clearTimeout(existingTimer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      if (toast.tone !== "error") {
        const timer = setTimeout(() => {
          toastTimersRef.current.delete(id);
          dismissToast(id);
        }, 5500);
        toastTimersRef.current.set(id, timer);
      }
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const refreshBootstrap = useCallback(async () => {
    setBootStatus("loading");
    setBootError(null);
    try {
      const [healthRes, userRes, campaignList] = await Promise.all([
        api.healthCheck(),
        api.getCurrentUser(),
        api.listCampaigns(),
      ]);
      setHealth(healthRes);
      setCurrentUser(userRes);
      setCampaigns(campaignList);
      setBootStatus("ready");
    } catch (error) {
      setBootError(normalizeApiError(error));
      setBootStatus("error");
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  return (
    <AppContext.Provider
      value={{
        bootStatus,
        bootError,
        health,
        currentUser,
        campaigns,
        refreshBootstrap,
        pushToast,
        dismissToast,
      }}
    >
      {children}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
