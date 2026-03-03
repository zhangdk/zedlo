import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore } from '../../store';
import { listShapePacks, listShapePackLoaders, loadShapePack, getShape } from '../../shapes';
import type { ShapePackManifest, ShapePackLoader } from '../../types/shape';

export function ShapePanel() {
  const { t } = useTranslation();
  const pendingPlaceShape = useFlowStore((s) => s.pendingPlaceShape);
  const setPendingPlaceShape = useFlowStore((s) => s.setPendingPlaceShape);
  const setActiveTool = useFlowStore((s) => s.setActiveTool);
  const [collapsedPacks, setCollapsedPacks] = useState<Set<string>>(new Set());
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(
    () => new Set(['builtin:extended']),
  );
  const [loadingPacks, setLoadingPacks] = useState<Set<string>>(new Set());
  // Increment to force re-render after lazy pack load
  const [, setRevision] = useState(0);

  const togglePack = useCallback((packId: string) => {
    setCollapsedPacks((prev) => {
      const next = new Set(prev);
      if (next.has(packId)) next.delete(packId);
      else next.add(packId);
      return next;
    });
  }, []);

  const toggleCategory = useCallback((key: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const handleLoadPack = useCallback(async (loader: ShapePackLoader) => {
    setLoadingPacks((prev) => new Set(prev).add(loader.id));
    await loadShapePack(loader.id);
    setLoadingPacks((prev) => {
      const next = new Set(prev);
      next.delete(loader.id);
      return next;
    });
    setRevision((r) => r + 1);
  }, []);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, shape: string) => {
    e.dataTransfer.setData('text/plain', shape);
    e.dataTransfer.effectAllowed = 'copy';
  };

  // 点击形状：进入放置模式，切换到 add-node 工具
  const handleShapeClick = useCallback(
    (shape: string) => {
      if (pendingPlaceShape === shape) {
        // 再次点击同一形状 → 取消放置模式
        setPendingPlaceShape(null);
        setActiveTool('select');
      } else {
        setActiveTool('add-node');
        setPendingPlaceShape(shape);
      }
    },
    [pendingPlaceShape, setPendingPlaceShape, setActiveTool],
  );

  const packs = listShapePacks();
  const loaders = listShapePackLoaders();

  return (
    <div className="shapes">
      <div className="shape-panel__header">{t('shapePanel.title')}</div>
      <div className="shape-panel__groups">
        {packs.map((pack) => (
          <PackGroup
            key={pack.id}
            pack={pack}
            isCollapsed={collapsedPacks.has(pack.id)}
            collapsedCategories={collapsedCategories}
            pendingPlaceShape={pendingPlaceShape}
            onTogglePack={togglePack}
            onToggleCategory={toggleCategory}
            onDragStart={handleDragStart}
            onShapeClick={handleShapeClick}
            t={t}
          />
        ))}
        {loaders.map((loader) => (
          <UnloadedPackRow
            key={loader.id}
            loader={loader}
            isLoading={loadingPacks.has(loader.id)}
            onLoad={handleLoadPack}
            t={t}
          />
        ))}
      </div>
    </div>
  );
}

// ─── Pack Group ─────────────────────────────────────────────

interface PackGroupProps {
  pack: ShapePackManifest;
  isCollapsed: boolean;
  collapsedCategories: Set<string>;
  pendingPlaceShape: string | null;
  onTogglePack: (packId: string) => void;
  onToggleCategory: (key: string) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, shape: string) => void;
  onShapeClick: (shape: string) => void;
  t: (key: string) => string;
}

function PackGroup({
  pack,
  isCollapsed,
  collapsedCategories,
  pendingPlaceShape,
  onTogglePack,
  onToggleCategory,
  onDragStart,
  onShapeClick,
  t,
}: PackGroupProps) {
  return (
    <div className="shape-group">
      <button
        className="shape-group__header"
        onClick={() => onTogglePack(pack.id)}
        aria-expanded={!isCollapsed}
      >
        <span className={`shape-group__chevron ${isCollapsed ? '' : 'shape-group__chevron--open'}`}>
          &#9654;
        </span>
        <span>{t(pack.nameKey)}</span>
      </button>
      {!isCollapsed && (
        <div className="shape-group__body">
          {pack.categories.map((cat) => {
            const catKey = `${pack.id}:${cat.id}`;
            const isCatCollapsed = collapsedCategories.has(catKey);
            return (
              <div key={cat.id} className="shape-category">
                <button
                  className="shape-category__header"
                  onClick={() => onToggleCategory(catKey)}
                  aria-expanded={!isCatCollapsed}
                >
                  <span
                    className={`shape-group__chevron ${isCatCollapsed ? '' : 'shape-group__chevron--open'}`}
                  >
                    &#9654;
                  </span>
                  <span>{t(cat.nameKey)}</span>
                </button>
                {!isCatCollapsed && (
                  <div className="shape-panel__grid">
                    {cat.shapes.map((shapeName) => {
                      const def = getShape(shapeName);
                      if (!def) return null;
                      const Icon = def.icon;
                      const isActive = pendingPlaceShape === shapeName;
                      return (
                        <div
                          key={shapeName}
                          className={`shape-panel__item${isActive ? ' shape-panel__item--active' : ''}`}
                          draggable="true"
                          onDragStart={(e) => onDragStart(e, shapeName)}
                          onClick={() => onShapeClick(shapeName)}
                          title={t(`shapePanel.${shapeName}`)}
                        >
                          <div className="shape-panel__icon">
                            <Icon />
                          </div>
                          <span>{t(`shapePanel.${shapeName}`)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Unloaded Pack Row ──────────────────────────────────────

interface UnloadedPackRowProps {
  loader: ShapePackLoader;
  isLoading: boolean;
  onLoad: (loader: ShapePackLoader) => void;
  t: (key: string) => string;
}

function UnloadedPackRow({ loader, isLoading, onLoad, t }: UnloadedPackRowProps) {
  return (
    <div className="shape-group">
      <button
        className="shape-group__header shape-group__header--unloaded"
        onClick={() => !isLoading && onLoad(loader)}
        disabled={isLoading}
      >
        <span className="shape-group__load-icon">{isLoading ? '...' : '+'}</span>
        <span>{t(loader.nameKey)}</span>
      </button>
    </div>
  );
}
