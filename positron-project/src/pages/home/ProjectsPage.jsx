import React, { useEffect, useState } from 'react';
import { useTranslation } from '../../context/LanguageContext';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { FolderProjectItem } from '../../components/ui/FolderProjectItem.jsx';
import '../../../../shared/style/project/home/myproject.css';
import { useToast } from "@/components/ui/ToastNotification.jsx";
import { ErrorState } from "@/components/common/ErrorState.jsx";
import { EmptyStateContainer } from "@/components/common/EmptyStateContainer.jsx";
import { apiFetch } from "@/api/client.js";

const mapProjectItem = (item) => {
    const p = item?.project ?? item;
    const ownerUser = p?.owner?.user ?? p?.owner ?? {};
    const ownerName = `${ownerUser.firstName ?? ''} ${ownerUser.lastName ?? ''}`.trim();

    return {
        ...p,
        project_id: p.id,
        project_uuid: p.uuid,
        project_nom: p.name,
        project_description: p.description,
        project_date_debut: p.start_at,
        project_date_fin: p.end_at,
        project_statut_label: (p.status?.label ?? 'actif').toLowerCase(),
        project_access_label: (p.access?.label ?? 'public').toLowerCase(),
        owner_name: ownerName,
        owner_avatar: ownerUser.avatarFileName ?? '',
    };
};

export function ProjectsPage() {
    const { t } = useTranslation();
    const { notify } = useToast();
    const [projects, setProjects] = useState([]);
    const [filter, setFilter] = useState('tout');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        apiFetch('/me/projects')
            .then((res) => {
                if (!res.success) throw new Error(res.message);
                const rawList = Array.isArray(res.data) ? res.data : (res.data?.projects ?? []);
                setProjects(rawList.map(mapProjectItem));
            })
            .catch(() => setError("an error occurred while loading your projects"))
            .finally(() => setLoading(false));
    }, []);

    const handleStatusChange = (uuid, newStatus) => {
        setProjects(prev => prev.map(p =>
            p.project_uuid === uuid
                ? { ...p, project_statut_label: newStatus, status: { ...p.status, label: newStatus } }
                : p
        ));
        notify("Projet modifié", "Tous les changements sont enregistrés.", "success");
        //TODO actionDB
    };

    const handleEdit = (project) => {
        console.log("Éditer le projet :", project);
        //TODO edit modal + actionDB
    };

    const handleDelete = async (project) => {
        try {
            await apiFetch(`/projects/${project.project_uuid}`, { method: 'DELETE' });
            setProjects(prev => prev.filter(p => p.project_uuid !== project.project_uuid));
            notify("Projet supprimé", "Le projet a bien été supprimé.", "success");
        } catch (err) {
            notify("Erreur", err.message || "Impossible de supprimer le projet.", "error");
        }
    };

    if (loading) {
        return (
            <article className="dash-page">
                <LoadingSpinner
                    caption={t('we are looking for your projects... even the ones you had forgotten about')}
                />
            </article>
        );
    }

    if (error) {
        return (
            <article className="dash-page">
                <ErrorState
                    title="Impossible de charger vos projets"
                    description={error}
                    onRetry={() => window.location.reload()}
                />
            </article>
        );
    }

    const filteredProjects = projects.filter(p => {
        if (filter === 'tout') return true;
        return p.project_statut_label === filter;
    });

    return (
        <article className="dash-page">
            <div className="proj-filters">
                <button
                    className={`proj-filter-btn ${filter === 'tout' ? 'active' : ''}`}
                    onClick={() => setFilter('tout')}
                >
                    <i className="ti ti-layout-grid" />{t('all')}
                </button>
                <button
                    className={`proj-filter-btn ${filter === 'actif' ? 'active' : ''}`}
                    onClick={() => setFilter('actif')}
                >
                    <i className="ti ti-activity" />{t('active')}
                </button>
                <button
                    className={`proj-filter-btn ${filter === 'pause' ? 'active' : ''}`}
                    onClick={() => setFilter('pause')}
                >
                    <i className="ti ti-player-pause" />{t('paused')}
                </button>
                <button
                    className={`proj-filter-btn ${filter === 'termine' ? 'active' : ''}`}
                    onClick={() => setFilter('termine')}
                >
                    <i className="ti ti-check" />{t('finished')}
                </button>
            </div>

            {projects.length === 0 ? (
                <div className="dash-empty proj-empty-global">
                    <i className="ti ti-folder-off" />
                    <p>{t("You haven't created any projects yet")}.</p>
                    <button className="proj-create-btn" onClick={() => window.location.href = '/project/create'}>
                        <i className="ti ti-plus" /> {t('create my first project')}
                    </button>
                </div>
            ) : filteredProjects.length === 0 ? (
                <EmptyStateContainer />
            ) : (
                <div className="projects-folder-grid">
                    {filteredProjects.map((project) => (
                        <FolderProjectItem
                            key={project.project_uuid}
                            project={project}
                            onEdit={handleEdit}
                            from={{ path: '/myprojects', label: 'Mes projets' }}
                            onChangeStatus={handleStatusChange}
                            onDelete={handleDelete}
                        />
                    ))}
                </div>
            )}
        </article>
    );
}