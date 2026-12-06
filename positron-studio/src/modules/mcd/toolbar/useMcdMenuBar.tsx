import type { McdDiagram, MldCartouche, MldTable } from "@/types/mcd.ts";
import type { SqlDialect } from "../generator/sqlGenerator";
import type { MenuBarCategory } from "@/components/ui/MenuBar";
import type { CanvasViewMode, RightPanelMode } from "../constants/initialDiagram";
import { downloadWinDesignXml } from "../export/export-xml";
import { triggerWinDesignXmlImport } from "../import/import-xml";
import { triggerJsonImport } from "../import/import-json";
import { downloadMldPdf } from "../export/export-pdf";
import { studioToast } from "@/components/ui/ToastManager";

interface UseMcdMenuBarParams {
    diagram: McdDiagram;
    mldTables: MldTable[];
    activeCartouche: MldCartouche;
    canvasView: CanvasViewMode;
    rightPanel: RightPanelMode;
    dialect: SqlDialect;
    hasDeletableSelection: boolean;
    onResetDiagram: () => void;
    onSaveDiagram: () => void;
    onOpenModal: () => void;
    onImportDiagram: (imported: McdDiagram) => void;
    onDownloadSql: () => void;
    onSelectAll: () => void;
    onAddEntity: () => void;
    onAssociationToolClick: () => void;
    onAddInheritance: () => void;
    onAddCif: () => void;
    onAddComment: () => void;
    onDeleteSelected: () => void;
    onChangeCanvasView: (view: CanvasViewMode) => void;
    onToggleSqlPanel: () => void;
    onToggleCartouche: () => void;
    onResetZoom: () => void;
    onChangeDialect: (dialect: SqlDialect) => void;
}

export function useMcdMenuBar(params: UseMcdMenuBarParams): MenuBarCategory[] {
    return [
        {
            id: "file",
            label: " Fichier",
            items: [
                { id: "new", label: "Nouveau", icon: "ti ti-file-plus", onClick: params.onResetDiagram },
                { id: "save", label: "Enregistrer", icon: "ti ti-device-floppy", onClick: params.onSaveDiagram },
                { id: "open", label: "Ouvrir", icon: "ti ti-cloud-down", onClick: params.onOpenModal },
                { type: "separator" },
                {
                    type: "submenu",
                    id: "submenu_import",
                    label: "Importer",
                    icon: "ti ti-file-import",
                    subItems: [
                        { id: "import_sql", label: "Script SQL (.sql)", icon: "ti ti-database-import", onClick: null },
                        {
                            id: "import_json",
                            label: "MCD (.json)",
                            icon: "ti ti-braces",
                            onClick: () => triggerJsonImport(params.onImportDiagram),
                        },
                        {
                            id: "import_xml",
                            label: "MCD (.xml)",
                            icon: "ti ti-file-type-xml",
                            onClick: () => triggerWinDesignXmlImport(params.onImportDiagram),
                        },
                    ],
                },
                {
                    type: "submenu",
                    id: "submenu_export",
                    label: "Exporter",
                    icon: "ti ti-file-export",
                    subItems: [
                        { id: "export_sql", label: "Script SQL (.sql)", icon: "ti ti-database-export", onClick: params.onDownloadSql },
                        {
                            id: "export_pdf",
                            label: "MLD (.pdf)",
                            icon: "ti ti-file-type-pdf",
                            onClick: () => {
                                downloadMldPdf(params.mldTables, params.activeCartouche, params.dialect, "schema_mld.pdf");
                            },
                        },
                        {
                            id: "export_json",
                            label: "MCD (.json)",
                            icon: "ti ti-braces",
                            onClick: () => {
                                const blob = new Blob([JSON.stringify(params.diagram, null, 2)], { type: "application/json" });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = "diagramme_mcd.json";
                                a.click();
                                URL.revokeObjectURL(url);
                                studioToast.success("Export JSON terminé", "Le fichier diagramme_mcd.json a été téléchargé.");
                            },
                        },
                        {
                            id: "export_xml",
                            label: "MCD (.xml)",
                            icon: "ti ti-file-type-xml",
                            onClick: () => {
                                downloadWinDesignXml(params.diagram, "diagramme_windesign.xml");
                                studioToast.success("Export XML terminé", "Le fichier diagramme_windesign.xml a été généré.");
                            },
                        },
                    ],
                },
            ],
        },
        {
            id: "edit",
            label: "Édition",
            items: [
                { id: "select_all", label: "Tout sélectionner", icon: "ti ti-select-all", onClick: params.onSelectAll },
                {
                    type: "submenu",
                    id: "new_node",
                    label: "Ajouter au diagramme",
                    icon: "ti ti-circle-plus",
                    subItems: [
                        { id: "new_entity", label: "Entité", icon: "ti ti-freeze-row", onClick: params.onAddEntity },
                        { id: "new_assos", label: "Association", icon: "ti ti-connection", onClick: params.onAssociationToolClick },
                        { id: "new_inherit", label: "Héritage", icon: "ti ti-triangle", onClick: params.onAddInheritance },
                        { id: "new_constraint", label: "Contrainte", icon: "ti ti-circle-letter-c", onClick: params.onAddCif },
                        { id: "new_comment", label: "Commentaire", icon: "ti ti-note", onClick: params.onAddComment },
                    ],
                },
                { type: "separator" },
                {
                    id: "delete",
                    label: "Supprimer",
                    icon: "ti ti-trash",
                    shortcut: "Suppr",
                    disabled: !params.hasDeletableSelection,
                    danger: true,
                    onClick: params.onDeleteSelected,
                },
            ],
        },
        {
            id: "view",
            label: "Affichage",
            items: [
                {
                    type: "submenu",
                    id: "view_data",
                    label: "Vue des données",
                    icon: "ti ti-eye",
                    subItems: [
                        {
                            id: "view_mcd",
                            label: "Modèle Conceptuel",
                            checked: params.canvasView === "mcd",
                            onClick: () => params.onChangeCanvasView("mcd"),
                        },
                        {
                            id: "view_mld",
                            label: "Modèle Logique",
                            checked: params.canvasView === "mld",
                            onClick: () => params.onChangeCanvasView("mld"),
                        },
                    ],
                },
                {
                    id: "view_sql",
                    label: "Voir script SQL",
                    icon: "ti ti-eye",
                    checked: params.rightPanel === "sql",
                    onClick: params.onToggleSqlPanel,
                },
                { type: "separator" },
                {
                    id: "toggle_cartouche",
                    label: "Cartouche d'infos MLD",
                    icon: "ti ti-note",
                    checked: params.activeCartouche.visible,
                    onClick: params.onToggleCartouche,
                },
                { id: "reset_zoom", label: "Réinitialiser le zoom", icon: "ti ti-zoom-reset", onClick: params.onResetZoom },
            ],
        },
        {
            id: "settings",
            label: "Paramètre",
            items: [
                {
                    type: "submenu",
                    id: "dialect",
                    label: "Dialecte SQL",
                    icon: "ti ti-database-code",
                    subItems: [
                        {
                            id: "dialect_mysql",
                            label: "MySQL",
                            checked: params.dialect === "mysql",
                            onClick: () => params.onChangeDialect("mysql"),
                        },
                        {
                            id: "dialect_postgresql",
                            label: "PostgreSQL",
                            checked: params.dialect === "postgresql",
                            onClick: () => params.onChangeDialect("postgresql"),
                        },
                        {
                            id: "dialect_oracl",
                            label: "Oracle",
                            checked: undefined,
                            onClick: null },
                    ],
                },
            ],
        },
    ];
}