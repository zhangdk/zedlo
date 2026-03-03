import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore, useFlowStoreApi } from '../../store';
import { getDatabase } from '../../db';
import { listVersions } from '../../db/repositories/graphRepository';
import type { GraphVersion } from '../../db/repositories/graphRepository';
import { RestoreVersionCommand } from '../../commands';

interface VersionHistoryPanelProps {
  onClose: () => void;
}

export function VersionHistoryPanel({ onClose }: VersionHistoryPanelProps) {
  const { t } = useTranslation();
  const currentGraphId = useFlowStore((s) => s.currentGraphId);
  const execute = useFlowStore((s) => s.execute);
  const storeApi = useFlowStoreApi();

  const versions: GraphVersion[] = useMemo(() => {
    if (!currentGraphId) return [];
    try {
      const db = getDatabase();
      return listVersions(db, currentGraphId);
    } catch {
      return [];
    }
  }, [currentGraphId]);

  const handleRestore = (version: GraphVersion) => {
    const confirmed = window.confirm(t('versionHistory.restoreConfirm'));
    if (!confirmed) return;
    execute(new RestoreVersionCommand(storeApi, version));
    onClose();
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleString();
  };

  return (
    <div className="version-panel">
      <div className="version-panel__header">
        <span>{t('versionHistory.title')}</span>
        <button className="version-panel__close" onClick={onClose}>
          &times;
        </button>
      </div>
      <div className="version-panel__list">
        {versions.length === 0 ? (
          <div className="version-panel__empty">{t('versionHistory.empty')}</div>
        ) : (
          versions.map((v) => (
            <div key={v.id} className="version-panel__item">
              <div className="version-panel__item-header">
                <span className="version-panel__version">v{v.versionNumber}</span>
                <span className="version-panel__date">{formatDate(v.createdAt)}</span>
              </div>
              <div className="version-panel__desc">
                {v.description ||
                  (v.description === '' ? t('versionHistory.autoSave') : v.description)}
              </div>
              <button className="version-panel__restore-btn" onClick={() => handleRestore(v)}>
                {t('versionHistory.restore')}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
