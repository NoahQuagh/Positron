import {
    createContext,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import {
    ToastItem,
    ToastManager,
    studioToast,
    type ToastPosition,
} from "./ToastManager";
import "@shared/style/studio/ui/toast-notification.css";

interface ToastCardProps {
    toast: ToastItem;
    onDismiss: (id: string) => void;
}

function ToastCard({ toast, onDismiss }: ToastCardProps) {
    return (
        <div
            className={`ps-toast ${toast.status}${toast.isClosing ? " hide" : ""}`}
            role="status"
            aria-live="polite"
        >
            <div className="ps-toast-icon">
                <i className={toast.icon} />
            </div>

            <div className="ps-toast-content">
                <div className="ps-toast-title">{toast.title}</div>
                {toast.description && (
                    <div className="ps-toast-desc">{toast.description}</div>
                )}
            </div>

            <button
                type="button"
                className="ps-toast-close"
                onClick={() => onDismiss(toast.id)}
                aria-label="Fermer la notification"
            >
                <i className="ti ti-x" />
            </button>
        </div>
    );
}

const ToastContext = createContext<ToastManager | null>(null);

interface ToastProviderProps {
    children: ReactNode;
    manager?: ToastManager;
    defaultPosition?: ToastPosition;
}

export function ToastProvider({
                                  children,
                                  manager = studioToast,
                                  defaultPosition = "bottom-right",
                              }: ToastProviderProps) {
    const [toasts, setToasts] = useState<ToastItem[]>(() => manager.getSnapshot());
    const [position, setPosition] = useState<ToastPosition>(defaultPosition);

    useEffect(() => {
        manager.setPosition(defaultPosition);
        return manager.subscribe((nextToasts, nextPosition) => {
            setToasts(nextToasts);
            setPosition(nextPosition);
        });
    }, [manager, defaultPosition]);

    return (
        <ToastContext.Provider value={manager}>
            {children}

            {toasts.length > 0 && (
                <div className={`ps-toast-container ${position}`}>
                    {toasts.map((toast) => (
                        <ToastCard
                            key={toast.id}
                            toast={toast}
                            onDismiss={(id) => manager.dismiss(id)}
                        />
                    ))}
                </div>
            )}
        </ToastContext.Provider>
    );
}

export function useToast(): ToastManager {
    const manager = useContext(ToastContext);
    if (!manager) {
        throw new Error("useToast doit être utilisé à l'intérieur d'un ToastProvider");
    }
    return manager;
}