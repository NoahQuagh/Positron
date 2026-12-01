import { useState, useCallback } from "react";

export interface RemoteCursor {
    userId: string;
    name: string;
    color: string;
    x: number;
    y: number;
}

export interface CollaborativeOptions {
    roomId?: string;
    userName?: string;
    userColor?: string;
}

export function useCollaborativeDiagram<TState>(
    initialState: TState,
    _options?: CollaborativeOptions
) {
    const [state, setState] = useState<TState>(initialState);
    const [remoteCursors] = useState<RemoteCursor[]>([]);

    // Mutation atomique -> mappée vers Y.Doc.transact()
    const updateDiagram = useCallback((updater: (prev: TState) => TState) => {
        setState((prev) => updater(prev));
    }, []);

    // Diffusion de position curseur -> mappée vers awareness.setLocalStateField('cursor', pos)
    const broadcastCursor = useCallback((_worldPos: { x: number; y: number }) => {
        // Futur hook Yjs Awareness : awareness.setLocalStateField("cursor", worldPos)
    }, []);

    return {
        diagram: state,
        updateDiagram,
        remoteCursors,
        broadcastCursor,
    };
}