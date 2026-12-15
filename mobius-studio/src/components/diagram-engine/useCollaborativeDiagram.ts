import { useState, useEffect, useCallback, useRef } from "react";
import { createEchoInstance } from "@/api/echo";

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
    firstName?: string;
    lastName?: string;
    email?: string;
    avatarFileName?: string;
    color: string;
}

export interface CollaborativeOptions {
    roomId?: string | null;
    userId?: string;
    userName?: string;
    userAvatar?: string;
    userColor?: string;
    maxEditors?: number;
}

export interface UpdateDiagramOptions {
    immediate?: boolean;
}

const CURSOR_THROTTLE_MS = 60;
const PATCH_THROTTLE_MS = 250;
const CURSOR_TTL_MS = 4000;
const LOCAL_EDIT_GUARD_MS = 2000;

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
    const presentIdsRef = useRef<Set<string>>(new Set());

    const lastCursorSentRef = useRef<number>(0);
    const lastPatchSentRef = useRef<number>(0);
    const lastLocalEditAtRef = useRef<number>(0);
    const pendingPatchRef = useRef<Partial<TState>>({});
    const patchTimerRef = useRef<number | null>(null);

    const latestStateRef = useRef<TState>(state);
    latestStateRef.current = state;

    const maxEditors = options?.maxEditors ?? 10;

    const userMetaRef = useRef({
        userId: options?.userId || "",
        userName: options?.userName || "Collaborateur",
        userAvatar: options?.userAvatar || "",
        userColor: options?.userColor || "#3b82f6",
    });
    userMetaRef.current = {
        userId: options?.userId || "",
        userName: options?.userName || "Collaborateur",
        userAvatar: options?.userAvatar || "",
        userColor: options?.userColor || "#3b82f6",
    };

    const normalizeMember = (raw: any): CollaboratorMember | null => {
        if (!raw || raw.id === undefined || raw.id === null) return null;

        const isMe = String(raw.id) === userMetaRef.current.userId;
        const firstName = raw.firstName || "";
        const lastName = raw.lastName || "";
        const name = `${firstName} ${lastName}`.trim() || raw.name || raw.email || `Utilisateur ${raw.id}`;
        const avatarFileName = raw.avatarFileName || (isMe ? userMetaRef.current.userAvatar : undefined);

        return {
            id: String(raw.id),
            name,
            firstName: firstName || undefined,
            lastName: lastName || undefined,
            email: raw.email,
            avatarFileName,
            color: raw.color || "#3b82f6",
        };
    };

    const roomId = options?.roomId;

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

        try {
            channel.whisper("diagram-patch", {
                senderTabId: tabIdRef.current,
                patch,
            });
        } catch {
            // Canal en cours de reconnexion : on réinjecte le patch pour l'envoi suivant
            pendingPatchRef.current = { ...patch, ...pendingPatchRef.current };
        }
    }, [roomId]);

    useEffect(() => {
        const interval = window.setInterval(() => {
            const now = Date.now();
            setRemoteCursors((prev) => prev.filter((c) => now - c.updatedAt < CURSOR_TTL_MS));
        }, 1500);
        return () => window.clearInterval(interval);
    }, []);

    useEffect(() => {
        if (!options?.userId) return;

        const selfMember: CollaboratorMember = {
            id: options.userId,
            name: options.userName || "Collaborateur",
            avatarFileName: options.userAvatar || undefined,
            color: options.userColor || "#3b82f6",
        };

        presentIdsRef.current.add(selfMember.id);

        setMembers((prev) => {
            const others = prev.filter((u) => u.id !== selfMember.id);
            return [selfMember, ...others];
        });

        const channel = channelRef.current;
        if (channel && roomId) {
            try {
                channel.whisper("member-announce", selfMember);
            } catch {
                // Canal pas encore souscrit : sera envoyé dans .here()
            }
        }
    }, [roomId, options?.userId, options?.userName, options?.userAvatar, options?.userColor]);

    useEffect(() => {
        if (!roomId) {
            presentIdsRef.current.clear();
            setRemoteCursors([]);
            setIsReadOnly(false);
            return;
        }

        const myTabId = tabIdRef.current;
        const echo = createEchoInstance();
        const channel = echo.join(`diagram.${roomId}`);
        channelRef.current = channel;

        const announceSelf = () => {
            const meta = userMetaRef.current;
            if (!meta.userId) return;
            try {
                channel.whisper("member-announce", {
                    id: meta.userId,
                    name: meta.userName,
                    avatarFileName: meta.userAvatar || undefined,
                    color: meta.userColor,
                });
            } catch {
                // Ignoré si non souscrit
            }
        };

        const syncPresentMembers = (users: any[]) => {
            const validUsers = users.map(normalizeMember).filter((u): u is CollaboratorMember => u !== null);
            const activeIds = new Set(validUsers.map((u) => u.id));
            if (userMetaRef.current.userId) {
                activeIds.add(userMetaRef.current.userId);
            }
            presentIdsRef.current = activeIds;

            setMembers((prev) => {
                const map = new Map<string, CollaboratorMember>();
                for (const u of prev) {
                    if (activeIds.has(u.id)) map.set(u.id, u);
                }
                for (const u of validUsers) {
                    const existing = map.get(u.id);
                    map.set(u.id, {
                        ...existing,
                        ...u,
                        avatarFileName: u.avatarFileName || existing?.avatarFileName,
                    });
                }
                const next = Array.from(map.values());
                setIsReadOnly(next.length > maxEditors);
                return next;
            });
        };

        const removeMemberById = (rawId: unknown) => {
            const leavingId = String(rawId ?? "");
            if (!leavingId || leavingId === userMetaRef.current.userId) return;
            presentIdsRef.current.delete(leavingId);
            setMembers((prev) => {
                const next = prev.filter((u) => u.id !== leavingId);
                setIsReadOnly(next.length > maxEditors);
                return next;
            });
            setRemoteCursors((prev) => prev.filter((c) => c.userId !== leavingId));
        };

        channel
            .here((users: any[]) => {
                syncPresentMembers(users);
                announceSelf();

                window.setTimeout(() => {
                    announceSelf();
                    try {
                        channel.whisper("member-sync-request", { requesterTabId: myTabId });
                    } catch {
                        // Ignoré
                    }
                }, 250);

                // Ne demander une synchro complète que si on n'a pas de modifications locales récentes
                const hasRecentLocalWork =
                    Object.keys(pendingPatchRef.current).length > 0 ||
                    performance.now() - lastLocalEditAtRef.current < LOCAL_EDIT_GUARD_MS;

                if (users.length > 1 && !hasRecentLocalWork) {
                    channel.whisper("diagram-sync-request", {
                        requesterTabId: myTabId,
                    });
                } else if (users.length > 1 && hasRecentLocalWork) {
                    // Si le socket s'est reconnecté après une édition locale, on pousse notre état à jour
                    flushPendingPatch();
                }
            })
            .joining((rawUser: any) => {
                const user = normalizeMember(rawUser);
                if (user) {
                    presentIdsRef.current.add(user.id);
                    setMembers((prev) => {
                        const existing = prev.find((u) => u.id === user.id);
                        const merged: CollaboratorMember = {
                            ...existing,
                            ...user,
                            avatarFileName: user.avatarFileName || existing?.avatarFileName,
                        };
                        const next = [...prev.filter((u) => u.id !== user.id), merged];
                        setIsReadOnly(next.length > maxEditors);
                        return next;
                    });
                }
                announceSelf();
            })
            .leaving((user: any) => {
                removeMemberById(user?.id ?? user?.use_id ?? user?.userId);
            });

        if (channel.subscription?.bind) {
            channel.subscription.bind("pusher:member_removed", (member: any) => {
                removeMemberById(member?.id ?? member?.info?.id);
            });
        }

        channel.listenForWhisper("member-announce", (incoming: CollaboratorMember) => {
            const incomingId = String(incoming?.id ?? "");
            if (!incomingId || !presentIdsRef.current.has(incomingId)) return;

            setMembers((prev) =>
                prev.map((u) =>
                    u.id === incomingId
                        ? {
                            ...u,
                            name: incoming.name || u.name,
                            avatarFileName: incoming.avatarFileName || u.avatarFileName,
                            color: incoming.color || u.color,
                        }
                        : u
                )
            );
        });

        channel.listenForWhisper("member-leave", (payload: { userId?: string }) => {
            removeMemberById(payload?.userId);
        });

        channel.listenForWhisper("member-sync-request", (payload: { requesterTabId?: string }) => {
            if (payload?.requesterTabId === myTabId) return;
            announceSelf();
        });

        channel.listenForWhisper("diagram-sync-request", (payload: { requesterTabId?: string }) => {
            if (payload?.requesterTabId === myTabId) return;
            channel.whisper("diagram-full-sync", {
                senderTabId: myTabId,
                state: latestStateRef.current,
            });
            announceSelf();
        });

        channel.listenForWhisper("diagram-full-sync", (payload: { senderTabId?: string; state?: TState }) => {
            if (!payload?.state || payload.senderTabId === myTabId) return;

            // Empêche un full-sync tardif d'écraser une frappe ou un déplacement local récent
            const hasPendingLocal = Object.keys(pendingPatchRef.current).length > 0;
            const isEditingLocally = performance.now() - lastLocalEditAtRef.current < LOCAL_EDIT_GUARD_MS;
            if (hasPendingLocal || isEditingLocally) return;

            latestStateRef.current = payload.state;
            setState(payload.state);
        });

        channel.listenForWhisper(
            "diagram-patch",
            (payload: { senderTabId?: string; patch?: Partial<TState> }) => {
                if (!payload?.patch || payload.senderTabId === myTabId) return;

                setState((prev) => {
                    const next = { ...prev };
                    (Object.keys(payload.patch!) as (keyof TState)[]).forEach((key) => {
                        // Ne pas écraser une clé qui a un patch local en cours d'envoi
                        if (!(key in pendingPatchRef.current)) {
                            next[key] = payload.patch![key] as TState[keyof TState];
                        }
                    });
                    latestStateRef.current = next;
                    return next;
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

        const handlePageHide = () => {
            flushPendingPatch();
            channel.whisper("cursor-leave", { tabId: myTabId });
            channel.whisper("member-leave", { userId: userMetaRef.current.userId });
        };
        window.addEventListener("pagehide", handlePageHide);

        return () => {
            window.removeEventListener("pagehide", handlePageHide);
            if (patchTimerRef.current !== null) {
                window.clearTimeout(patchTimerRef.current);
                patchTimerRef.current = null;
            }
            try {
                channel.whisper("cursor-leave", { tabId: myTabId });
                channel.whisper("member-leave", { userId: userMetaRef.current.userId });
            } catch {
                // Ignoré à la fermeture
            }
            echo.leave(`diagram.${roomId}`);
            echo.disconnect();
            channelRef.current = null;
        };
    }, [roomId, maxEditors, flushPendingPatch]);

    const updateDiagram = useCallback(
        (updater: (prev: TState) => TState, updateOptions?: UpdateDiagramOptions) => {
            if (isReadOnly) return;

            const prev = latestStateRef.current;
            const next = updater(prev);
            latestStateRef.current = next;
            lastLocalEditAtRef.current = performance.now();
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

            try {
                channel.whisper("cursor-move", {
                    userId: meta.userId,
                    tabId: tabIdRef.current,
                    name: meta.userName,
                    color: meta.userColor,
                    x: worldPos.x,
                    y: worldPos.y,
                    updatedAt: Date.now(),
                });
            } catch {
                // Ignoré si le canal n'est pas encore prêt
            }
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