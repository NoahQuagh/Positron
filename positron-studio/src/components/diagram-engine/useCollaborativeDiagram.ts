import { useState, useEffect, useCallback, useRef } from "react";
import { createEchoInstance } from "../../api/echo";

export interface RemoteCursor {
    userId: string;
    tabId: string;
    name: string;
    color: string;
    x: number;
    y: number;
    updatedAt: number;
}

export interface CollaboratorMember {
    id: string;
    name: string;
    color: string;
}

export interface CollaborativeOptions {
    roomId?: string | null;
    userId?: string;
    userName?: string;
    userColor?: string;
    maxEditors?: number;
}

export interface UpdateDiagramOptions {
    /** Force l'envoi immédiat sans attendre la fenêtre de throttle (ex: fin de drag, édition texte) */
    immediate?: boolean;
}

const CURSOR_THROTTLE_MS = 35; // ~28 Hz réseau -> lissé à 60+ FPS en CSS
const PATCH_THROTTLE_MS = 45;  // ~22 Hz réseau pendant un drag continu
const CURSOR_TTL_MS = 4000;

function getTabId(): string {
    let tabId = sessionStorage.getItem("mcd_collab_tab_id");
    if (!tabId) {
        tabId = `tab_${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem("mcd_collab_tab_id", tabId);
    }
    return tabId;
}

export function useCollaborativeDiagram<TState extends Record<string, any>>(
    initialState: TState,
    options?: CollaborativeOptions
) {
    const [state, setState] = useState<TState>(initialState);
    const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([]);
    const [members, setMembers] = useState<CollaboratorMember[]>([]);
    const [isReadOnly, setIsReadOnly] = useState<boolean>(false);

    const channelRef = useRef<any>(null);
    const tabIdRef = useRef<string>(getTabId());

    // Refs pour le throttling réseau
    const lastCursorSentRef = useRef<number>(0);
    const lastPatchSentRef = useRef<number>(0);
    const pendingPatchRef = useRef<Partial<TState>>({});
    const patchTimerRef = useRef<number | null>(null);

    const latestStateRef = useRef<TState>(state);
    latestStateRef.current = state;

    const maxEditors = options?.maxEditors ?? 10;

    const userMetaRef = useRef({
        userId: options?.userId || "",
        userName: options?.userName || "Collaborateur",
        userColor: options?.userColor || "#3b82f6",
    });
    userMetaRef.current = {
        userId: options?.userId || "",
        userName: options?.userName || "Collaborateur",
        userColor: options?.userColor || "#3b82f6",
    };

    const roomId = options?.roomId;

    // Purge immédiate des patchs accumulés vers Reverb
    const flushPendingPatch = useCallback(() => {
        if (patchTimerRef.current !== null) {
            window.clearTimeout(patchTimerRef.current);
            patchTimerRef.current = null;
        }

        const channel = channelRef.current;
        const patch = pendingPatchRef.current;
        if (!channel || !roomId || Object.keys(patch).length === 0) return;

        pendingPatchRef.current = {};
        lastPatchSentRef.current = performance.now();

        channel.whisper("diagram-patch", {
            senderTabId: tabIdRef.current,
            patch,
        });
    }, [roomId]);

    // Nettoyage des curseurs inactifs (> 4s)
    useEffect(() => {
        const interval = window.setInterval(() => {
            const now = Date.now();
            setRemoteCursors((prev) => prev.filter((c) => now - c.updatedAt < CURSOR_TTL_MS));
        }, 1500);
        return () => window.clearInterval(interval);
    }, []);

    useEffect(() => {
        if (!roomId) {
            setRemoteCursors([]);
            setMembers([]);
            setIsReadOnly(false);
            return;
        }

        const myTabId = tabIdRef.current;
        const echo = createEchoInstance();
        const channel = echo.join(`diagram.${roomId}`);
        channelRef.current = channel;

        channel
            .here((users: CollaboratorMember[]) => {
                setMembers(users);
                setIsReadOnly(users.length > maxEditors);

                if (users.length > 1) {
                    channel.whisper("diagram-sync-request", {
                        requesterTabId: myTabId,
                    });
                }
            })
            .joining((user: CollaboratorMember) => {
                setMembers((prev) => {
                    const next = [...prev.filter((u) => u.id !== user.id), user];
                    setIsReadOnly(next.length > maxEditors);
                    return next;
                });
            })
            .leaving((user: CollaboratorMember) => {
                setMembers((prev) => {
                    const next = prev.filter((u) => u.id !== user.id);
                    setIsReadOnly(next.length > maxEditors);
                    return next;
                });
                setRemoteCursors((prev) => prev.filter((c) => c.userId !== String(user.id)));
            });

        channel.listenForWhisper("diagram-sync-request", (payload: { requesterTabId?: string }) => {
            if (payload?.requesterTabId === myTabId) return;
            channel.whisper("diagram-full-sync", {
                senderTabId: myTabId,
                state: latestStateRef.current,
            });
        });

        channel.listenForWhisper("diagram-full-sync", (payload: { senderTabId?: string; state?: TState }) => {
            if (!payload?.state || payload.senderTabId === myTabId) return;
            latestStateRef.current = payload.state;
            setState(payload.state);
        });

        channel.listenForWhisper(
            "diagram-patch",
            (payload: { senderTabId?: string; patch?: Partial<TState> }) => {
                if (!payload?.patch || payload.senderTabId === myTabId) return;
                setState((prev) => {
                    const merged = { ...prev, ...payload.patch };
                    latestStateRef.current = merged;
                    return merged;
                });
            }
        );

        channel.listenForWhisper("cursor-move", (cursor: RemoteCursor) => {
            if (!cursor?.tabId || cursor.tabId === myTabId) return;
            setRemoteCursors((prev) => {
                const others = prev.filter((c) => c.tabId !== cursor.tabId);
                return [...others, { ...cursor, updatedAt: Date.now() }];
            });
        });

        channel.listenForWhisper("cursor-leave", (payload: { tabId?: string }) => {
            if (!payload?.tabId) return;
            setRemoteCursors((prev) => prev.filter((c) => c.tabId !== payload.tabId));
        });

        const handleBeforeUnload = () => {
            flushPendingPatch();
            channel.whisper("cursor-leave", { tabId: myTabId });
        };
        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            window.removeEventListener("beforeunload", handleBeforeUnload);
            if (patchTimerRef.current !== null) {
                window.clearTimeout(patchTimerRef.current);
                patchTimerRef.current = null;
            }
            channel.whisper("cursor-leave", { tabId: myTabId });
            echo.leave(`diagram.${roomId}`);
            echo.disconnect();
            channelRef.current = null;
        };
    }, [roomId, maxEditors, flushPendingPatch]);

    // Mutation locale instantanée + diffusion réseau throttlée (ou immédiate)
    const updateDiagram = useCallback(
        (updater: (prev: TState) => TState, updateOptions?: UpdateDiagramOptions) => {
            if (isReadOnly) return;

            const prev = latestStateRef.current;
            const next = updater(prev);
            latestStateRef.current = next;
            setState(next);

            if (!channelRef.current || !roomId) return;

            let hasChanges = false;
            (Object.keys(next) as (keyof TState)[]).forEach((key) => {
                if (prev[key] !== next[key]) {
                    pendingPatchRef.current[key] = next[key];
                    hasChanges = true;
                }
            });

            if (!hasChanges) return;

            if (updateOptions?.immediate) {
                flushPendingPatch();
                return;
            }

            const now = performance.now();
            const elapsed = now - lastPatchSentRef.current;

            if (elapsed >= PATCH_THROTTLE_MS) {
                flushPendingPatch();
            } else if (patchTimerRef.current === null) {
                patchTimerRef.current = window.setTimeout(
                    flushPendingPatch,
                    PATCH_THROTTLE_MS - elapsed
                );
            }
        },
        [roomId, isReadOnly, flushPendingPatch]
    );

    const broadcastCursor = useCallback(
        (worldPos: { x: number; y: number }) => {
            const channel = channelRef.current;
            const meta = userMetaRef.current;
            if (!channel || !roomId) return;

            const now = performance.now();
            if (now - lastCursorSentRef.current < CURSOR_THROTTLE_MS) return;
            lastCursorSentRef.current = now;

            channel.whisper("cursor-move", {
                userId: meta.userId,
                tabId: tabIdRef.current,
                name: meta.userName,
                color: meta.userColor,
                x: worldPos.x,
                y: worldPos.y,
                updatedAt: Date.now(),
            });
        },
        [roomId]
    );

    return {
        diagram: state,
        updateDiagram,
        remoteCursors,
        broadcastCursor,
        members,
        isReadOnly,
        flushPendingPatch,
    };
}