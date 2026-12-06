export type ToastStatus = "success" | "error" | "info" | "warning" | "neutral" | "loading";
export type ToastPosition = "bottom-right" | "bottom-left" | "top-right" | "top-left";

export interface ToastOptions {
    id?: string;
    title: string;
    description?: string;
    status?: ToastStatus;
    duration?: number;
    icon?: string;
}

export interface ToastPromiseState<T = unknown> {
    title: string;
    description?: string | ((value: T) => string);
    duration?: number;
    icon?: string;
}

export interface ToastPromiseMessages<T = unknown> {
    loading: {
        title: string;
        description?: string;
        icon?: string;
    };
    success: ToastPromiseState<T> | ((result: T) => ToastPromiseState<T>);
    error: ToastPromiseState<unknown> | ((err: unknown) => ToastPromiseState<unknown>);
}

export class ToastItem {
    public readonly id: string;
    public title: string;
    public description: string;
    public status: ToastStatus;
    public duration: number;
    public icon: string;
    public isClosing: boolean = false;

    private static readonly DEFAULT_ICONS: Record<ToastStatus, string> = {
        success: "ti ti-check",
        error: "ti ti-alert-circle",
        warning: "ti ti-alert-triangle",
        info: "ti ti-info-circle",
        neutral: "ti ti-bell",
        loading: "ti ti-loader-2",
    };

    public static getDefaultIcon(status: ToastStatus): string {
        return ToastItem.DEFAULT_ICONS[status];
    }

    constructor(options: ToastOptions, defaultDuration = 4000) {
        this.id = options.id ?? `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        this.title = options.title;
        this.description = options.description ?? "";
        this.status = options.status ?? "info";
        this.duration = options.duration ?? (this.status === "loading" ? 0 : defaultDuration);
        this.icon = options.icon ?? ToastItem.getDefaultIcon(this.status);
    }
}

type ToastListener = (toasts: ToastItem[], position: ToastPosition) => void;

export class ToastManager {
    private toasts: ToastItem[] = [];
    private position: ToastPosition = "bottom-right";
    private timers = new Map<string, ReturnType<typeof setTimeout>>();
    private listeners = new Set<ToastListener>();
    private readonly defaultDuration: number;
    private readonly maxVisible: number;

    constructor(defaultDuration = 4000, maxVisible = 4) {
        this.defaultDuration = defaultDuration;
        this.maxVisible = maxVisible;
    }

    public subscribe(listener: ToastListener): () => void {
        this.listeners.add(listener);
        listener(this.getSnapshot(), this.position);
        return () => {
            this.listeners.delete(listener);
        };
    }

    public getSnapshot(): ToastItem[] {
        return [...this.toasts];
    }

    public getPosition(): ToastPosition {
        return this.position;
    }

    public setPosition(position: ToastPosition): void {
        this.position = position;
        this.emit();
    }

    public show(options: ToastOptions): string {
        const toast = new ToastItem(options, this.defaultDuration);

        const existingIndex = this.toasts.findIndex((t) => t.id === toast.id);
        if (existingIndex !== -1) {
            this.clearTimer(toast.id);
            this.toasts[existingIndex] = toast;
        } else {
            this.toasts = [...this.toasts, toast];
            if (this.toasts.length > this.maxVisible) {
                const oldest = this.toasts[0];
                if (oldest) this.dismiss(oldest.id);
            }
        }

        this.scheduleDismiss(toast);
        this.emit();
        return toast.id;
    }

    public notify(
        title: string,
        description = "",
        status: ToastStatus = "info",
        extra: Omit<ToastOptions, "title" | "description" | "status"> = {}
    ): string {
        return this.show({ title, description, status, ...extra });
    }

    public success(title: string, description = "", duration?: number): string {
        return this.notify(title, description, "success", { duration });
    }

    public error(title: string, description = "", duration?: number): string {
        return this.notify(title, description, "error", { duration });
    }

    public warning(title: string, description = "", duration?: number): string {
        return this.notify(title, description, "warning", { duration });
    }

    public info(title: string, description = "", duration?: number): string {
        return this.notify(title, description, "info", { duration });
    }

    public neutral(title: string, description = "", duration?: number): string {
        return this.notify(title, description, "neutral", { duration });
    }

    public loading(title: string, description = ""): string {
        return this.notify(title, description, "loading", { duration: 0 });
    }

    public async promise<T>(
        promiseOrFactory: Promise<T> | (() => Promise<T>),
        messages: ToastPromiseMessages<T>
    ): Promise<T> {
        const id = this.loading(messages.loading.title, messages.loading.description ?? "");

        try {
            const task = typeof promiseOrFactory === "function" ? promiseOrFactory() : promiseOrFactory;
            const result = await task;

            const resolvedSuccess =
                typeof messages.success === "function"
                    ? messages.success(result)
                    : messages.success;

            const successDesc =
                typeof resolvedSuccess.description === "function"
                    ? resolvedSuccess.description(result)
                    : resolvedSuccess.description ?? "";

            this.update(id, {
                status: "success",
                title: resolvedSuccess.title,
                description: successDesc,
                icon: resolvedSuccess.icon,
                duration: resolvedSuccess.duration ?? this.defaultDuration,
            });

            return result;
        } catch (err) {
            const resolvedError =
                typeof messages.error === "function"
                    ? messages.error(err)
                    : messages.error;

            const fallbackMsg = err instanceof Error ? err.message : "Une erreur est survenue.";
            const errorDesc =
                typeof resolvedError.description === "function"
                    ? resolvedError.description(err)
                    : resolvedError.description ?? fallbackMsg;

            this.update(id, {
                status: "error",
                title: resolvedError.title,
                description: errorDesc,
                icon: resolvedError.icon,
                duration: resolvedError.duration ?? this.defaultDuration,
            });

            throw err;
        }
    }

    public update(id: string, patch: Partial<Omit<ToastOptions, "id">>): void {
        const target = this.toasts.find((t) => t.id === id);
        if (!target) return;

        if (patch.title !== undefined) target.title = patch.title;
        if (patch.description !== undefined) target.description = patch.description;
        if (patch.status !== undefined) {
            target.status = patch.status;
            if (!patch.icon) {
                target.icon = ToastItem.getDefaultIcon(patch.status);
            }
        }
        if (patch.icon !== undefined) target.icon = patch.icon;
        if (patch.duration !== undefined) {
            target.duration = patch.duration;
            this.clearTimer(id);
            this.scheduleDismiss(target);
        }

        this.emit();
    }

    public dismiss(id: string): void {
        const target = this.toasts.find((t) => t.id === id);
        if (!target || target.isClosing) return;

        this.clearTimer(id);
        target.isClosing = true;
        this.emit();

        setTimeout(() => {
            this.toasts = this.toasts.filter((t) => t.id !== id);
            this.emit();
        }, 250);
    }

    public clear(): void {
        this.timers.forEach((timer) => clearTimeout(timer));
        this.timers.clear();
        this.toasts = [];
        this.emit();
    }

    private scheduleDismiss(toast: ToastItem): void {
        if (toast.duration <= 0) return;
        const timer = setTimeout(() => {
            this.dismiss(toast.id);
        }, toast.duration);
        this.timers.set(toast.id, timer);
    }

    private clearTimer(id: string): void {
        const timer = this.timers.get(id);
        if (timer) {
            clearTimeout(timer);
            this.timers.delete(id);
        }
    }

    private emit(): void {
        const snapshot = this.getSnapshot();
        this.listeners.forEach((listener) => listener(snapshot, this.position));
    }
}

export const studioToast = new ToastManager(4000, 4);