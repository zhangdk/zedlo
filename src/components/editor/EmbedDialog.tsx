import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

interface EmbedDialogProps {
  open: boolean;
  onClose: () => void;
  graphId: string;
}

export function EmbedDialog({ open, onClose, graphId }: EmbedDialogProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const baseUrl = window.location.origin + window.location.pathname;
  const viewUrl = `${baseUrl}?mode=view&graph=${encodeURIComponent(graphId)}`;
  const iframeCode = `<iframe src="${viewUrl}" width="${width}" height="${height}" frameborder="0" sandbox="allow-scripts allow-same-origin" style="border-radius:8px;"></iframe>`;

  const copyToClipboard = useCallback(
    (text: string, setter: (v: boolean) => void) => {
      void navigator.clipboard.writeText(text).then(() => {
        setter(true);
        setTimeout(() => setter(false), 2000);
      });
    },
    [],
  );

  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ minWidth: 520 }}>
        <h2 className="modal__title">{t('embed.title')}</h2>
        <div className="modal__body">
          <p style={{ color: '#a0a0a0', fontSize: 13, marginBottom: 12 }}>
            {t('embed.description')}
          </p>

          <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
            <div className="modal__field" style={{ flex: 1, marginBottom: 0 }}>
              <label className="modal__label">{t('embed.width')}</label>
              <input
                className="modal__input"
                type="number"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                min={200}
                max={3840}
              />
            </div>
            <div className="modal__field" style={{ flex: 1, marginBottom: 0 }}>
              <label className="modal__label">{t('embed.height')}</label>
              <input
                className="modal__input"
                type="number"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                min={150}
                max={2160}
              />
            </div>
          </div>

          <div className="modal__field">
            <label className="modal__label">iframe</label>
            <textarea
              className="modal__input"
              readOnly
              value={iframeCode}
              rows={3}
              style={{ resize: 'none', fontFamily: 'monospace', fontSize: 12 }}
              onClick={(e) => (e.target as HTMLTextAreaElement).select()}
            />
          </div>

          <button
            className="btn btn--primary"
            style={{ width: '100%', marginBottom: 16 }}
            onClick={() => copyToClipboard(iframeCode, setCopiedCode)}
          >
            {copiedCode ? t('embed.copied') : t('embed.copyCode')}
          </button>

          <div className="modal__field">
            <label className="modal__label">{t('embed.viewLink')}</label>
            <input
              className="modal__input"
              readOnly
              value={viewUrl}
              style={{ fontFamily: 'monospace', fontSize: 12 }}
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
          </div>

          <button
            className="btn btn--ghost"
            style={{ width: '100%' }}
            onClick={() => copyToClipboard(viewUrl, setCopiedLink)}
          >
            {copiedLink ? t('embed.copied') : t('embed.copyLink')}
          </button>
        </div>

        <div className="modal__actions" style={{ marginTop: 16 }}>
          <button className="btn btn--ghost" onClick={onClose}>
            {t('embed.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
