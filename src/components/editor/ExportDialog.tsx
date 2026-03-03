import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useFlowStore } from '../../store';
import { exportWithViewPNG, exportWithViewPDF } from '../../utils/exportImage';
import type { ExportViewPreset } from '../../utils/exportImage';
import './export-dialog.css';

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  projectName: string;
}

const PRESETS: ExportViewPreset[] = ['current', 'top', 'front', 'isometric', 'multi-view'];

export function ExportDialog({ open, onClose, projectName }: ExportDialogProps) {
  const { t } = useTranslation();
  const [preset, setPreset] = useState<ExportViewPreset>('current');
  const getEffectiveNodePositions = useFlowStore((s) => s.getEffectiveNodePositions);
  const fov = useFlowStore((s) => s.fov);
  const addToast = useFlowStore((s) => s.addToast);

  if (!open) return null;

  const handleExportPNG = async () => {
    const positions = getEffectiveNodePositions();
    const ok = await exportWithViewPNG(projectName, preset, positions, fov);
    addToast(ok ? 'success' : 'error', t(ok ? 'toast.exportSuccess' : 'toast.exportFailed'));
    onClose();
  };

  const handleExportPDF = async () => {
    const positions = getEffectiveNodePositions();
    const ok = await exportWithViewPDF(projectName, preset, positions, fov);
    addToast(ok ? 'success' : 'error', t(ok ? 'toast.exportSuccess' : 'toast.exportFailed'));
    onClose();
  };

  return createPortal(
    <div className="export-dialog__overlay" onClick={onClose}>
      <div
        className="export-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={t('exportDialog.title')}
      >
        <h3 className="export-dialog__title">{t('exportDialog.title')}</h3>

        <label className="export-dialog__label">{t('exportDialog.viewPreset')}</label>
        <div className="export-dialog__presets">
          {PRESETS.map((p) => (
            <label key={p} className="export-dialog__preset">
              <input
                type="radio"
                name="exportPreset"
                value={p}
                checked={preset === p}
                onChange={() => setPreset(p)}
              />
              {t(`exportDialog.${p}`)}
            </label>
          ))}
        </div>

        <div className="export-dialog__actions">
          <button
            className="export-dialog__btn export-dialog__btn--primary"
            onClick={handleExportPNG}
          >
            {t('exportDialog.exportPNG')}
          </button>
          <button
            className="export-dialog__btn export-dialog__btn--primary"
            onClick={handleExportPDF}
          >
            {t('exportDialog.exportPDF')}
          </button>
          <button className="export-dialog__btn" onClick={onClose}>
            {t('exportDialog.cancel')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
