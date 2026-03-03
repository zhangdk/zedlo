import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore } from '../../store';
import { getDatabase, saveToStorage } from '../../db';
import {
  listProjects,
  createProject,
  deleteProject,
  updateProject,
} from '../../db/repositories/projectRepository';
import { listGraphsByProject, createGraph } from '../../db/repositories/graphRepository';
import type { Project } from '../../db/repositories/projectRepository';
import { ImportDialog } from '../import/ImportDialog';
import './project.css';

// ─── 默认图数据 ─────────────────────────────────────────────────
const DEFAULT_GRAPH_DATA = JSON.stringify({
  version: '2.0.0',
  layers: [
    {
      id: 'layer-default',
      label: '默认层',
      zIndex: 0,
      color: '#6366f1',
      opacity: 0.15,
    },
  ],
  nodes: [],
  edges: [],
});

// ─── CreateDialog ───────────────────────────────────────────────
interface CreateDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

function CreateDialog({ open, onClose, onCreated }: CreateDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const openProject = useFlowStore((s) => s.openProject);

  const handleCreate = async () => {
    const trimmedName = name.trim();
    if (trimmedName === '') {
      setError(t('project.nameRequired'));
      return;
    }

    setCreating(true);
    setError('');

    try {
      const db = getDatabase();
      const project = createProject(db, {
        name: trimmedName,
        description: description.trim(),
      });

      const graphRecord = createGraph(db, {
        projectId: project.id,
        name: t('project.defaultGraph'),
        graphData: DEFAULT_GRAPH_DATA,
      });

      await saveToStorage();
      onCreated();
      openProject(project.id, project.name, graphRecord.id);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('project.createFailed');
      setError(message);
      setCreating(false);
    }
  };

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal__title">{t('project.createTitle')}</h2>
        <div className="modal__body">
          <div className="modal__field">
            <label className="modal__label">{t('project.nameLabel')}</label>
            <input
              className="modal__input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !creating) {
                  void handleCreate();
                }
              }}
              placeholder={t('project.namePlaceholder')}
              autoFocus
            />
          </div>
          <div className="modal__field">
            <label className="modal__label">{t('project.descLabel')}</label>
            <input
              className="modal__input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !creating) {
                  void handleCreate();
                }
              }}
              placeholder={t('project.descPlaceholder')}
            />
          </div>
          {error !== '' && <div className="modal__warning">{error}</div>}
        </div>
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onClose} disabled={creating}>
            {t('project.cancel')}
          </button>
          <button
            className="btn btn--primary"
            onClick={() => void handleCreate()}
            disabled={creating}
          >
            {creating ? t('project.creating') : t('project.create')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── DeleteDialog ───────────────────────────────────────────────
interface DeleteDialogProps {
  project: Project | null;
  onClose: () => void;
  onDeleted: () => void;
}

function DeleteDialog({ project, onClose, onDeleted }: DeleteDialogProps) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    if (project === null) return;

    setDeleting(true);
    setError('');

    try {
      const db = getDatabase();
      deleteProject(db, project.id);
      await saveToStorage();
      onDeleted();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('project.deleteFailed');
      setError(message);
      setDeleting(false);
    }
  };

  if (project === null) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal__title">{t('project.deleteTitle')}</h2>
        <div className="modal__body">
          <p className="modal__warning">{t('project.deleteConfirm', { name: project.name })}</p>
          {error !== '' && <div className="modal__warning">{error}</div>}
        </div>
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onClose} disabled={deleting}>
            {t('project.cancel')}
          </button>
          <button
            className="btn btn--danger"
            onClick={() => void handleDelete()}
            disabled={deleting}
          >
            {deleting ? t('project.deleting') : t('project.delete')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── EditProjectDialog ──────────────────────────────────────────
interface EditProjectDialogProps {
  project: Project | null;
  onClose: () => void;
  onUpdated: () => void;
}

function EditProjectDialogInner({
  project,
  onClose,
  onUpdated,
}: EditProjectDialogProps & { project: Project }) {
  const { t } = useTranslation();
  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (trimmedName === '') {
      setError(t('project.nameRequired'));
      return;
    }

    setSaving(true);
    setError('');

    try {
      const db = getDatabase();
      updateProject(db, project.id, {
        name: trimmedName,
        description: description.trim(),
      });
      await saveToStorage();
      onUpdated();
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('project.saveFailed');
      setError(message);
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal__title">{t('project.editTitle')}</h2>
        <div className="modal__body">
          <div className="modal__field">
            <label className="modal__label">{t('project.nameLabel')}</label>
            <input
              className="modal__input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !saving) {
                  void handleSave();
                }
              }}
              placeholder={t('project.namePlaceholder')}
              autoFocus
            />
          </div>
          <div className="modal__field">
            <label className="modal__label">{t('project.descLabel')}</label>
            <input
              className="modal__input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !saving) {
                  void handleSave();
                }
              }}
              placeholder={t('project.descPlaceholder')}
            />
          </div>
          {error !== '' && <div className="modal__warning">{error}</div>}
        </div>
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onClose} disabled={saving}>
            {t('project.cancel')}
          </button>
          <button className="btn btn--primary" onClick={() => void handleSave()} disabled={saving}>
            {saving ? t('topbar.saving') : t('topbar.save')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Wrapper: 用 key={project.id} 在切换项目时重置表单状态，避免 effect 中 setState */
function EditProjectDialog({ project, onClose, onUpdated }: EditProjectDialogProps) {
  if (!project) return null;
  return (
    <EditProjectDialogInner
      key={project.id}
      project={project}
      onClose={onClose}
      onUpdated={onUpdated}
    />
  );
}

// ─── ProjectListPage ────────────────────────────────────────────
export function ProjectListPage() {
  const { t, i18n } = useTranslation();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [editTarget, setEditTarget] = useState<Project | null>(null);
  const openProject = useFlowStore((s) => s.openProject);

  const loadProjects = useCallback(() => {
    try {
      const db = getDatabase();
      const allProjects = listProjects(db);
      // 按最后修改时间倒序排列
      allProjects.sort((a, b) => b.updatedAt - a.updatedAt);
      setProjects(allProjects);
    } catch (err: unknown) {
      console.error('加载项目列表失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleOpenProject = async (project: Project) => {
    try {
      const db = getDatabase();
      let graphs = listGraphsByProject(db, project.id);

      if (graphs.length === 0) {
        // 项目下没有图，创建一个默认图
        const graphRecord = createGraph(db, {
          projectId: project.id,
          name: t('project.defaultGraph'),
          graphData: DEFAULT_GRAPH_DATA,
        });
        await saveToStorage();
        graphs = [graphRecord];
      }

      openProject(project.id, project.name, graphs[0].id);
    } catch (err: unknown) {
      console.error('打开项目失败:', err);
    }
  };

  const handleDeleteClick = (e: React.MouseEvent, project: Project) => {
    e.stopPropagation();
    setDeleteTarget(project);
  };

  if (loading) {
    return (
      <div className="project-list-page">
        <div className="project-list-page__header">
          <h1 className="project-list-page__title">Zedlo</h1>
        </div>
        <div className="project-list-page__content">
          <div className="empty-state">
            <div className="empty-state__text">{t('project.loading')}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="project-list-page">
      <div className="project-list-page__header">
        <h1 className="project-list-page__title">Zedlo</h1>
        <div className="project-list-page__actions">
          <select
            className="project-list-page__lang"
            value={i18n.language}
            onChange={(e) => void i18n.changeLanguage(e.target.value)}
            aria-label={t('language.label')}
          >
            <option value="en">{t('language.en')}</option>
            <option value="zh">{t('language.zh')}</option>
          </select>
          <button className="btn btn--ghost" onClick={() => setShowImport(true)}>
            {t('project.importBtn')}
          </button>
          <button className="btn btn--primary" onClick={() => setShowCreate(true)}>
            {t('project.createProject')}
          </button>
        </div>
      </div>

      <div className="project-list-page__content">
        {projects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon">📂</div>
            <div className="empty-state__text">{t('project.emptyText')}</div>
            <button className="btn btn--primary" onClick={() => setShowCreate(true)}>
              {t('project.createProject')}
            </button>
          </div>
        ) : (
          <div className="project-grid">
            {projects.map((project) => (
              <div
                key={project.id}
                className="project-card"
                onClick={() => void handleOpenProject(project)}
              >
                <h3 className="project-card__name">{project.name}</h3>
                <p className="project-card__description">
                  {project.description || t('project.noDescription')}
                </p>
                <div className="project-card__meta">
                  <span>
                    {t('project.lastModified')}：{new Date(project.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="project-card__actions">
                  <button
                    className="btn btn--ghost btn--small"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditTarget(project);
                    }}
                  >
                    {t('project.edit')}
                  </button>
                  <button
                    className="btn btn--danger btn--small"
                    onClick={(e) => handleDeleteClick(e, project)}
                  >
                    {t('project.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <CreateDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={loadProjects}
      />
      <DeleteDialog
        project={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={loadProjects}
      />
      <EditProjectDialog
        project={editTarget}
        onClose={() => setEditTarget(null)}
        onUpdated={loadProjects}
      />
      <ImportDialog open={showImport} onClose={() => setShowImport(false)} />
    </div>
  );
}
