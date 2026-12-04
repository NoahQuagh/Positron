import { useState, useEffect, useCallback, useRef } from "react";
import * as Y from "yjs";
import { createEchoInstance } from "../../api/echo";
//php artisan reverb:start --debug
export interface RemoteCursor {
    userId: string;
    name: string;
    color: string;
    x: number;
    y: number;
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
}

// Encodage / décodage Base64 pour transporter les updates binaires Yjs dans Reverb
function uint8ToBase64(bytes: Uint8Array): string {
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function base64ToUint8(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export function useCollaborativeDiagram<TState extends Record<string, any>>(
    initialState: TState,
    options?: CollaborativeOptions
) {
    const [state, setState] = useState<TState>(initialState);
    const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([]);
    const [members, setMembers] = useState<CollaboratorMember[]>([]);

    const ydocRef = useRef<Y.Doc | null>(null);
    const channelRef = useRef<any>(null);
    const lastCursorSentRef = useRef<number>(0);

    const roomId = options?.roomId;

    const latestStateRef = useRef<TState>(state);
    latestStateRef.current = state;



    useEffect(() => {
        if (!roomId) {
            setRemoteCursors([]);
            setMembers([]);
            return;
        }

        const ydoc = new Y.Doc();
        ydocRef.current = ydoc;
        const yRoot = ydoc.getMap<any>("diagram");

        ydoc.transact(() => {
            Object.entries(latestStateRef.current).forEach(([key, value]) => {
                yRoot.set(key, structuredClone(value));
            });
        }, "init");

        // Initialise le Y.Doc avec l'état chargé depuis Laravel
        ydoc.transact(() => {
            Object.entries(initialState).forEach(([key, value]) => {
                yRoot.set(key, structuredClone(value));
            });
        }, "init");

        const echo = createEchoInstance();
        const channel = echo.join(`diagram.${roomId}`);
        channelRef.current = channel;

        // 1. Gestion des membres connectés sur le diagramme
        channel
            .here((users: CollaboratorMember[]) => {
                setMembers(users);
                // Demande aux pairs déjà présents leur état Yjs le plus récent
                channel.whisper("yjs-sync-request", {
                    requesterId: options?.userId,
                });
            })
            .joining((user: CollaboratorMember) => {
                setMembers((prev) => [...prev.filter((u) => u.id !== user.id), user]);
            })
            .leaving((user: CollaboratorMember) => {
                setMembers((prev) => prev.filter((u) => u.id !== user.id));
                setRemoteCursors((prev) => prev.filter((c) => c.userId !== user.id));
            });

        // 2. Réception d'une demande de synchro par un nouvel arrivant
        channel.listenForWhisper("yjs-sync-request", () => {
            const fullUpdate = Y.encodeStateAsUpdate(ydoc);
            channel.whisper("yjs-update", {
                update: uint8ToBase64(fullUpdate),
            });
        });

        // 3. Application des modifications Yjs reçues d'un collaborateur
        channel.listenForWhisper("yjs-update", (payload: { update: string }) => {
            if (!payload?.update) return;
            Y.applyUpdate(ydoc, base64ToUint8(payload.update), "remote");
        });

        // 4. Réception des curseurs distants
        channel.listenForWhisper("cursor-move", (cursor: RemoteCursor) => {
            if (!cursor?.userId || cursor.userId === options?.userId) return;
            setRemoteCursors((prev) => {
                const others = prev.filter((c) => c.userId !== cursor.userId);
                return [...others, cursor];
            });
        });

        // 5. Envoi des updates locales vers Reverb + mise à jour du state React
        const handleDocUpdate = (update: Uint8Array, origin: unknown) => {
            if (origin !== "remote" && origin !== "init") {
                channel.whisper("yjs-update", {
                    update: uint8ToBase64(update),
                });
            }

            const next = {} as TState;
            yRoot.forEach((value, key) => {
                (next as any)[key] = value;
            });
            if (Object.keys(next).length > 0) {
                setState((prev) => ({ ...prev, ...next }));
            }
        };

        ydoc.on("update", handleDocUpdate);

        return () => {
            ydoc.off("update", handleDocUpdate);
            echo.leave(`diagram.${roomId}`);
            echo.disconnect();
            ydoc.destroy();
            ydocRef.current = null;
            channelRef.current = null;
        };
    }, [roomId]);

    // Mutation atomique appelée par McdEditor (déplacement, ajout entité, etc.)
    const updateDiagram = useCallback(
        (updater: (prev: TState) => TState) => {
            setState((prev) => {
                const next = updater(prev);
                const ydoc = ydocRef.current;

                if (ydoc && roomId) {
                    const yRoot = ydoc.getMap<any>("diagram");
                    ydoc.transact(() => {
                        (Object.keys(next) as (keyof TState)[]).forEach((key) => {
                            if (prev[key] !== next[key]) {
                                yRoot.set(key as string, structuredClone(next[key]));
                            }
                        });
                    }, "local");
                }

                return next;
            });
        },
        [roomId]
    );

    // Diffusion du curseur via Reverb Whisper (~30 FPS)
    const broadcastCursor = useCallback(
        (worldPos: { x: number; y: number }) => {
            const channel = channelRef.current;
            if (!channel || !roomId || !options?.userId) return;

            const now = performance.now();
            if (now - lastCursorSentRef.current < 33) return;
            lastCursorSentRef.current = now;

            channel.whisper("cursor-move", {
                userId: options.userId,
                name: options.userName || "Collaborateur",
                color: options.userColor || "#3b82f6",
                x: worldPos.x,
                y: worldPos.y,
            });
        },
        [roomId, options?.userId, options?.userName, options?.userColor]
    );

    return {
        diagram: state,
        updateDiagram,
        remoteCursors,
        broadcastCursor,
        members,
    };
}