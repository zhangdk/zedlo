import { useTranslation } from 'react-i18next';
import { useFlowStore } from '../../store';
import { listLayouts } from '../../layouts';

export function StatusBar() {
  const { t, i18n } = useTranslation();
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const layers = useFlowStore((s) => s.layers);
  const activeTool = useFlowStore((s) => s.activeTool);
  const pendingPlaceShape = useFlowStore((s) => s.pendingPlaceShape);
  const selectedNodeIds = useFlowStore((s) => s.selectedNodeIds);
  const snapToGrid = useFlowStore((s) => s.snapToGrid);
  const setSnapToGrid = useFlowStore((s) => s.setSnapToGrid);
  const activeLayout = useFlowStore((s) => s.activeLayout);
  const setActiveLayout = useFlowStore((s) => s.setActiveLayout);
  const viewMode = useFlowStore((s) => s.viewMode);
  const is2D = viewMode === '2d';

  // 工具名称映射，使用 i18n 翻译
  const toolLabels: Record<string, string> = {
    select: t('toolbar.select'),
    'add-node': t('toolbar.addNode'),
    'add-edge': t('toolbar.addEdge'),
    pan: t('toolbar.pan'),
    waypoint: t('toolbar.waypoint'),
  };

  return (
    <div className="statusbar" role="status">
      <span className="statusbar__item">
        {t('statusbar.nodes')}: {nodes.length}
      </span>
      <div className="statusbar__divider" role="separator" />
      <span className="statusbar__item">
        {t('statusbar.edges')}: {edges.length}
      </span>
      <div className="statusbar__divider" role="separator" />
      <span className="statusbar__item">
        {t('statusbar.layers')}: {layers.length}
      </span>
      <div className="statusbar__divider" role="separator" />
      <span className="statusbar__item">
        {t('statusbar.tool')}: {toolLabels[activeTool]}
      </span>
      {pendingPlaceShape && (
        <>
          <div className="statusbar__divider" role="separator" />
          <span className="statusbar__hint">
            {t('statusbar.clickToPlace', { shape: t(`shapePanel.${pendingPlaceShape}`) })}
          </span>
        </>
      )}
      {activeTool === 'waypoint' && (
        <>
          <div className="statusbar__divider" role="separator" />
          <span className="statusbar__hint">{t('statusbar.waypointHint')}</span>
        </>
      )}
      {activeTool === 'select' && selectedNodeIds.size > 0 && !is2D && (
        <>
          <div className="statusbar__divider" role="separator" />
          <span className="statusbar__hint">{t('statusbar.crossLayerHint')}</span>
        </>
      )}
      <div className="statusbar__spacer" />
      <span className="statusbar__item statusbar__item--mode">{viewMode.toUpperCase()}</span>
      <div className="statusbar__divider" role="separator" />
      <button
        className={`statusbar__snap-btn${snapToGrid ? ' statusbar__snap-btn--active' : ''}`}
        onClick={() => setSnapToGrid(!snapToGrid)}
        title={t('statusbar.snapToGrid')}
        aria-label={t('statusbar.snapToGrid')}
        aria-pressed={snapToGrid}
      >
        ⊡
      </button>
      <div className="statusbar__divider" role="separator" />
      <select
        className="statusbar__layout-select"
        value={activeLayout}
        onChange={(e) => setActiveLayout(e.target.value)}
        aria-label={t('statusbar.layout')}
      >
        {listLayouts()
          .filter((n) => n !== 'precomputed')
          .map((name) => (
            <option key={name} value={name}>
              {t(`layout.${name}`)}
            </option>
          ))}
      </select>
      <div className="statusbar__divider" role="separator" />
      <select
        className="statusbar__lang"
        value={i18n.language}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
        aria-label={t('language.label')}
      >
        <option value="en">{t('language.en')}</option>
        <option value="zh">{t('language.zh')}</option>
      </select>
    </div>
  );
}
