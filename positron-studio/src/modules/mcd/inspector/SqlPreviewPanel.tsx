import { useState, type CSSProperties } from "react";
import type { SqlDialect } from "../generator/sqlGenerator";

interface SqlPreviewPanelProps {
    sql: string;
    dialect: SqlDialect;
    onDialectChange: (dialect: SqlDialect) => void;
    onDownloadSql: () => void;
}

export function SqlPreviewPanel({ sql, dialect, onDialectChange, onDownloadSql }: SqlPreviewPanelProps) {
    const [copied, setCopied] = useState(false);

    const handleCopySql = async () => {
        await navigator.clipboard.writeText(sql);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };

    return (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#0c0c0e", overflow: "hidden" }}>
            <div style={{ padding: "10px 12px", borderBottom: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: 13 }}>Script DDL SQL</strong>
                    <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={handleCopySql} style={btnStyle("#27272a")}>
                            {copied ? "Copié !" : "Copier"}
                        </button>
                        <button onClick={onDownloadSql} style={btnStyle("#16a34a")}>
                            .sql ↓
                        </button>
                    </div>
                </div>
                <select
                    value={dialect}
                    onChange={(e) => onDialectChange(e.target.value as SqlDialect)}
                    style={{
                        width: "100%",
                        padding: "4px 8px",
                        borderRadius: 6,
                        border: "1px solid #3f3f46",
                        background: "#18181b",
                        color: "#fff",
                        fontSize: 12,
                    }}
                >
                    <option value="mysql">MySQL / MariaDB</option>
                    <option value="postgresql">PostgreSQL</option>
                </select>
            </div>

            <pre style={{ flex: 1, margin: 0, padding: 12, overflow: "auto", fontSize: 12, lineHeight: 1.5, color: "#a5f3fc", fontFamily: "monospace" }}>
                {sql}
            </pre>
        </div>
    );
}

const btnStyle = (bg: string): CSSProperties => ({
    padding: "6px 12px",
    borderRadius: 6,
    border: "none",
    background: bg,
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
});