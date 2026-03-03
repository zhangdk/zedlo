import { useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore, useFlowStoreApi } from '../../store';
import type { FlowStore } from '../../store';
import { getDatabase, saveToStorage } from '../../db';
import { createProject } from '../../db/repositories/projectRepository';
import { createGraph } from '../../db/repositories/graphRepository';
import { detectPlugin } from '../../plugins';
import './import.css';

interface ImportDialogProps {
  open: boolean;
  onClose: () => void;
  /** If provided, import as a new graph in this project */
  projectId?: string;
  /** Optional store API — if not provided, uses context */
  storeApi?: FlowStore;
}

export function ImportDialog({ open, onClose, projectId, storeApi: storeApiProp }: ImportDialogProps) {
  const { t } = useTranslation();
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState('');
  const [detectedFormat, setDetectedFormat] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const openProject = useFlowStore((s) => s.openProject);
  const addToast = useFlowStore((s) => s.addToast);
  const contextStoreApi = useFlowStoreApi();
  const resolvedStoreApi = storeApiProp ?? contextStoreApi;

  const detectFormat = useCallback((text: string) => {
    const plugin = detectPlugin(text);
    if (plugin) {
      setDetectedFormat(plugin.name);
      setError('');
    } else {
      setDetectedFormat(null);
      if (text.trim()) {
        setError(t('import.unsupportedFormat'));
      }
    }
  }, [t]);

  const handleTextChange = (text: string) => {
    setContent(text);
    detectFormat(text);
  };

  const readFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setContent(text);
      detectFormat(text);
    };
    reader.readAsText(file);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) readFile(file);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) readFile(file);
  };

  const handleImport = async () => {
    if (!detectedFormat) return;

    setImporting(true);
    setError('');

    try {
      const plugin = detectPlugin(content);
      if (!plugin) throw new Error(t('import.parseError'));

      const flowGraph = plugin.parse(content);
      const db = getDatabase();

      const graphName = fileName
        ? fileName.replace(/\.[^.]+$/, '')
        : t('import.defaultGraphName', { format: plugin.name });

      let targetProjectId = projectId;
      let targetProjectName = '';

      if (!targetProjectId) {
        // Create new project for import
        const projectName = fileName
          ? fileName.replace(/\.[^.]+$/, '')
          : t('import.defaultProjectName', { date: new Date().toLocaleDateString() });
        const project = createProject(db, {
          name: projectName,
          description: `从 ${plugin.name} 格式导入`,
        });
        targetProjectId = project.id;
        targetProjectName = project.name;
      } else {
        targetProjectName = resolvedStoreApi.getState().currentProjectName ?? '项目';
      }

      const graphRecord = createGraph(db, {
        projectId: targetProjectId,
        name: graphName,
        graphData: JSON.stringify(flowGraph),
      });

      await saveToStorage();
      addToast('success', t('toast.importSuccess'));
      openProject(targetProjectId, targetProjectName, graphRecord.id);
      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t('import.importFailed');
      setError(message);
      setImporting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal import-dialog" onClick={(e) => e.stopPropagation()}>
        <h2 className="modal__title">{t('import.title')}</h2>
        <div className="modal__body">
          {/* Drop zone */}
          <div
            className={`import-dialog__dropzone ${dragOver ? 'import-dialog__dropzone--active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleFileDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="import-dialog__dropzone-text">
              {fileName || t('import.dropText')}
            </div>
            <div className="import-dialog__dropzone-hint">
              {t('import.dropHint')}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.mmd,.mermaid,.drawio,.xml,.txt,.puml,.plantuml,.pu,.wsd,.dot,.gv"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
          </div>

          <div className="import-dialog__divider">
            <span>{t('import.orText')}</span>
          </div>

          {/* Text paste */}
          <div className="modal__field">
            <label className="modal__label">{t('import.pasteLabel')}</label>
            <textarea
              className="modal__input import-dialog__textarea"
              value={content}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder={t('import.pastePlaceholder')}
              rows={8}
            />
          </div>

          {/* Status */}
          {detectedFormat !== null && (
            <div className="import-dialog__status import-dialog__status--success">
              {t('import.detectedFormat', { format: detectedFormat.toUpperCase() })}
            </div>
          )}
          {error !== '' && <div className="modal__warning">{error}</div>}
        </div>

        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onClose} disabled={importing}>
            {t('import.cancel')}
          </button>
          <button
            className="btn btn--primary"
            onClick={() => void handleImport()}
            disabled={importing || detectedFormat === null}
          >
            {importing ? t('import.importing') : t('import.import')}
          </button>
        </div>
      </div>
    </div>
  );
}
