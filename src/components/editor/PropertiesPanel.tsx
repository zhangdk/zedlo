import { useTranslation } from 'react-i18next';
import { useFlowStore, useFlowStoreApi } from '../../store';
import {
  UpdateNodeCommand,
  RemoveNodeCommand,
  UpdateEdgeCommand,
  RemoveEdgeCommand,
  UpdateLayerCommand,
  RemoveLayerCommand,
  CompoundCommand,
  MoveNodeCommand,
  SwapLayerOrderCommand,
} from '../../commands';
import { listShapes } from '../../shapes';
import { useState } from 'react';
import type { TextStyle } from '../../types';
import { resolveTextStyle } from '../../types';
import {
  getWebFonts,
  getSystemFonts,
  getDefaultFamily,
  getFontUrl,
  isSystemFontsSupported,
  loadSystemFonts,
  ensureFontLoaded,
  preloadFont,
} from '../../services/fontService';

function TextStyleEditor({
  textStyle,
  onChange,
  showAlign = false,
}: {
  textStyle?: TextStyle;
  onChange: (updates: Partial<TextStyle>) => void;
  showAlign?: boolean;
}) {
  const { t } = useTranslation();
  const ts = resolveTextStyle(textStyle);
  const webFonts = getWebFonts();
  const sysFonts = getSystemFonts();
  const [systemLoaded, setSystemLoaded] = useState(sysFonts.length > 0);
  const [loadingSystem, setLoadingSystem] = useState(false);

  const handleFontChange = (family: string) => {
    // Web 字体：预加载验证 URL，失败时不应用
    const url = getFontUrl(family);
    if (url && url.startsWith('http')) {
      preloadFont(url).then((ok) => {
        if (ok) onChange({ fontFamily: family });
      });
      return;
    }
    // 系统字体需要先加载 blob URL 再更新
    if (family && sysFonts.some((f) => f.family === family)) {
      ensureFontLoaded(family).then(() => onChange({ fontFamily: family }));
    } else {
      onChange({ fontFamily: family });
    }
  };

  const handleLoadSystemFonts = () => {
    setLoadingSystem(true);
    loadSystemFonts().then((fonts) => {
      if (fonts.length > 0) setSystemLoaded(true);
      setLoadingSystem(false);
    });
  };

  return (
    <div className="panel__section">
      <div className="panel__section-title">{t('panel.textStyle')}</div>
      <div className="panel__row">
        <label className="panel__label">{t('panel.fontFamily')}</label>
        <select
          className="panel__select"
          value={ts.fontFamily}
          onChange={(e) => handleFontChange(e.target.value)}
          style={{ flex: 1 }}
        >
          <option value="">{t('panel.fontAuto', { font: getDefaultFamily() })}</option>
          <optgroup label={t('panel.webFonts')}>
            {webFonts.map((f) => (
              <option key={f.family} value={f.family}>
                {f.label}
              </option>
            ))}
          </optgroup>
          {systemLoaded && sysFonts.length > 0 && (
            <optgroup label={t('panel.systemFonts')}>
              {sysFonts.map((f) => (
                <option key={f.family} value={f.family}>
                  {f.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        {isSystemFontsSupported() && !systemLoaded && (
          <button
            className="panel__toggle"
            onClick={handleLoadSystemFonts}
            disabled={loadingSystem}
            title={t('panel.loadSystemFonts')}
            style={{ marginLeft: 4, padding: '2px 6px', fontSize: 11 }}
          >
            {loadingSystem ? '...' : '+'}
          </button>
        )}
      </div>
      <div className="panel__row">
        <label className="panel__label">{t('panel.fontSize')}</label>
        <input
          className="panel__input"
          type="number"
          step="0.5"
          min="6"
          max="72"
          value={parseFloat(ts.fontSize.toFixed(2))}
          onChange={(e) => onChange({ fontSize: parseFloat(e.target.value) || 12 })}
        />
      </div>
      <div className="panel__row">
        <label className="panel__label">{t('panel.bold')}</label>
        <button
          className={`panel__toggle${ts.bold ? ' panel__toggle--active' : ''}`}
          onClick={() => onChange({ bold: !ts.bold })}
          aria-label={t('panel.bold')}
          style={{ fontWeight: 'bold', minWidth: 28 }}
        >
          B
        </button>
        <label className="panel__label" style={{ marginLeft: 8 }}>
          {t('panel.italic')}
        </label>
        <button
          className={`panel__toggle${ts.italic ? ' panel__toggle--active' : ''}`}
          onClick={() => onChange({ italic: !ts.italic })}
          aria-label={t('panel.italic')}
          style={{ fontStyle: 'italic', minWidth: 28 }}
        >
          I
        </button>
      </div>
      <div className="panel__row">
        <label className="panel__label">{t('panel.fontColor')}</label>
        <input
          className="panel__color-input"
          type="color"
          value={ts.fontColor}
          onChange={(e) => onChange({ fontColor: e.target.value })}
        />
      </div>
      {showAlign && (
        <div className="panel__row">
          <label className="panel__label">{t('panel.textAlign')}</label>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['left', 'center', 'right'] as const).map((align) => (
              <button
                key={align}
                className={`panel__toggle${ts.textAlign === align ? ' panel__toggle--active' : ''}`}
                onClick={() => onChange({ textAlign: align })}
                aria-label={t(`panel.align${align.charAt(0).toUpperCase() + align.slice(1)}`)}
                style={{ minWidth: 28 }}
              >
                {align === 'left' ? '\u2190' : align === 'right' ? '\u2192' : '\u2194'}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function PropertiesPanel() {
  const { t } = useTranslation();
  const storeApi = useFlowStoreApi();
  const selectedNodeIds = useFlowStore((s) => s.selectedNodeIds);
  const selectedEdgeId = useFlowStore((s) => s.selectedEdgeId);
  const selectedLayerId = useFlowStore((s) => s.selectedLayerId);
  const nodes = useFlowStore((s) => s.nodes);
  const edges = useFlowStore((s) => s.edges);
  const layers = useFlowStore((s) => s.layers);
  const clearSelection = useFlowStore((s) => s.clearSelection);
  const selectLayer = useFlowStore((s) => s.selectLayer);
  const positionVersion = useFlowStore((s) => s.positionVersion);
  const execute = useFlowStore((s) => s.execute);
  const viewMode = useFlowStore((s) => s.viewMode);
  const is2D = viewMode === '2d';

  // --- 单节点选中 ---
  if (selectedNodeIds.size === 1) {
    const nodeId = [...selectedNodeIds][0];
    const node = nodes.find((n) => n.id === nodeId);
    if (node) {
      const opacity = node.style?.opacity ?? node.opacity ?? 1;
      return (
        <>
          <div className="panel__header">{t('panel.nodeProperties')}</div>
          <div className="panel__section">
            <div className="panel__row">
              <label className="panel__label" htmlFor="node-label">
                {t('panel.label')}
              </label>
              <input
                id="node-label"
                className="panel__input"
                type="text"
                value={node.label}
                onChange={(e) =>
                  execute(new UpdateNodeCommand(storeApi, nodeId, { label: e.target.value }))
                }
              />
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="node-shape">
                {t('panel.shape')}
              </label>
              <select
                id="node-shape"
                className="panel__select"
                value={node.shape}
                onChange={(e) =>
                  execute(new UpdateNodeCommand(storeApi, nodeId, { shape: e.target.value }))
                }
              >
                {listShapes().map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="node-color">
                {t('panel.color')}
              </label>
              <input
                id="node-color"
                className="panel__color-input"
                type="color"
                value={node.color}
                onChange={(e) =>
                  execute(new UpdateNodeCommand(storeApi, nodeId, { color: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="panel__section">
            <div className="panel__section-title">{t('panel.size')}</div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="node-width">
                {t('panel.width')}
              </label>
              <input
                id="node-width"
                className="panel__input"
                type="number"
                step="0.1"
                min="0.1"
                value={parseFloat((node.width ?? 1).toFixed(2))}
                onChange={(e) =>
                  execute(
                    new UpdateNodeCommand(storeApi, nodeId, {
                      width: parseFloat(e.target.value) || 0.1,
                    }),
                  )
                }
              />
            </div>
            {!is2D && (
              <div className="panel__row">
                <label className="panel__label" htmlFor="node-height">
                  {t('panel.height')}
                </label>
                <input
                  id="node-height"
                  className="panel__input"
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={parseFloat((node.height ?? 1).toFixed(2))}
                  onChange={(e) =>
                    execute(
                      new UpdateNodeCommand(storeApi, nodeId, {
                        height: parseFloat(e.target.value) || 0.1,
                      }),
                    )
                  }
                />
              </div>
            )}
            <div className="panel__row">
              <label className="panel__label" htmlFor="node-depth">
                {t('panel.depth')}
              </label>
              <input
                id="node-depth"
                className="panel__input"
                type="number"
                step="0.1"
                min="0.1"
                value={parseFloat((node.depth ?? 1).toFixed(2))}
                onChange={(e) =>
                  execute(
                    new UpdateNodeCommand(storeApi, nodeId, {
                      depth: parseFloat(e.target.value) || 0.1,
                    }),
                  )
                }
              />
            </div>
          </div>

          <div className="panel__section">
            <div className="panel__section-title">{t('panel.layer')}</div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="node-layer">
                {t('panel.layer')}
              </label>
              <select
                id="node-layer"
                className="panel__select"
                value={node.layerId}
                onChange={(e) => {
                  const newLayerId = e.target.value;
                  const s = storeApi.getState();
                  const newLayerPos = s.getEffectiveLayerPositions().get(newLayerId);
                  const effectivePositions = s.getEffectiveNodePositions();
                  const currentPos = effectivePositions.get(nodeId);
                  const cmds = [new UpdateNodeCommand(storeApi, nodeId, { layerId: newLayerId })];
                  if (newLayerPos) {
                    const fromPos = currentPos ?? { x: 0, y: 0, z: 0 };
                    const toPos = {
                      x: currentPos?.x ?? 0,
                      y: newLayerPos.y,
                      z: currentPos?.z ?? 0,
                    };
                    cmds.push(new MoveNodeCommand(storeApi, nodeId, fromPos, toPos) as never);
                  }
                  execute(new CompoundCommand(cmds));
                }}
              >
                {layers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="panel__section">
            <div className="panel__row">
              <label className="panel__label" htmlFor="node-opacity">
                {t('panel.opacity')}
              </label>
              <input
                id="node-opacity"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(e) =>
                  execute(
                    new UpdateNodeCommand(storeApi, nodeId, {
                      style: { ...node.style, opacity: parseFloat(e.target.value) },
                    }),
                  )
                }
              />
              <span aria-hidden="true">{opacity.toFixed(2)}</span>
            </div>
          </div>

          <TextStyleEditor
            textStyle={node.textStyle}
            onChange={(updates) =>
              execute(
                new UpdateNodeCommand(storeApi, nodeId, {
                  textStyle: { ...node.textStyle, ...updates },
                }),
              )
            }
            showAlign
          />

          <div className="panel__section">
            <button
              className="panel__button panel__button--danger"
              onClick={() => {
                execute(new RemoveNodeCommand(storeApi, nodeId));
                clearSelection();
              }}
              aria-label={t('panel.deleteNode')}
            >
              {t('panel.deleteNode')}
            </button>
          </div>
        </>
      );
    }
  }

  // --- 多节点选中（批量编辑） ---
  if (selectedNodeIds.size > 1) {
    const selectedNodes = nodes.filter((n) => selectedNodeIds.has(n.id));

    const allShapes = new Set(selectedNodes.map((n) => n.shape));
    const commonShape = allShapes.size === 1 ? [...allShapes][0] : null;

    const allColors = new Set(selectedNodes.map((n) => n.color));
    const commonColor = allColors.size === 1 ? [...allColors][0] : null;

    return (
      <>
        <div className="panel__header">{t('panel.batchEdit', { count: selectedNodeIds.size })}</div>
        <div className="panel__section">
          <div className="panel__stat">
            <span className="panel__label">{t('panel.selected')}</span>
            <span className="panel__stat-value">{selectedNodeIds.size}</span>
          </div>
          <div className="panel__row">
            <span className="panel__label">{t('panel.shape')}</span>
            <select
              className="panel__select"
              value={commonShape ?? ''}
              onChange={(e) => {
                const value = e.target.value;
                const cmds = [...selectedNodeIds].map(
                  (id) => new UpdateNodeCommand(storeApi, id, { shape: value }),
                );
                execute(new CompoundCommand(cmds));
              }}
            >
              {!commonShape && (
                <option value="" disabled>
                  {t('panel.mixed')}
                </option>
              )}
              {listShapes().map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="panel__row">
            <span className="panel__label">{t('panel.color')}</span>
            <input
              className="panel__color-input"
              type="color"
              value={commonColor ?? '#888888'}
              onChange={(e) => {
                const value = e.target.value;
                const cmds = [...selectedNodeIds].map(
                  (id) => new UpdateNodeCommand(storeApi, id, { color: value }),
                );
                execute(new CompoundCommand(cmds));
              }}
            />
            {!commonColor && <span>{t('panel.mixed')}</span>}
          </div>
        </div>

        <TextStyleEditor
          textStyle={(() => {
            const merged: Partial<TextStyle> = {};
            const keys: (keyof TextStyle)[] = [
              'fontFamily',
              'fontSize',
              'bold',
              'italic',
              'fontColor',
              'textAlign',
            ];
            for (const key of keys) {
              const vals = new Set(selectedNodes.map((n) => resolveTextStyle(n.textStyle)[key]));
              if (vals.size === 1) (merged as Record<string, unknown>)[key] = [...vals][0];
            }
            return merged as TextStyle;
          })()}
          onChange={(updates) => {
            const cmds = [...selectedNodeIds].map((id) => {
              const n = nodes.find((nd) => nd.id === id);
              return new UpdateNodeCommand(storeApi, id, {
                textStyle: { ...n?.textStyle, ...updates },
              });
            });
            execute(new CompoundCommand(cmds));
          }}
          showAlign
        />
      </>
    );
  }

  // --- 边选中 ---
  if (selectedEdgeId) {
    const edge = edges.find((e) => e.id === selectedEdgeId);
    if (edge) {
      const sourceNode = nodes.find((n) => n.id === edge.source);
      const targetNode = nodes.find((n) => n.id === edge.target);
      return (
        <>
          <div className="panel__header">{t('panel.edgeProperties')}</div>
          <div className="panel__section">
            <div className="panel__row">
              <label className="panel__label" htmlFor="edge-label">
                {t('panel.label')}
              </label>
              <input
                id="edge-label"
                className="panel__input"
                type="text"
                value={edge.label ?? ''}
                onChange={(e) =>
                  execute(
                    new UpdateEdgeCommand(storeApi, selectedEdgeId, {
                      label: e.target.value || undefined,
                    }),
                  )
                }
              />
            </div>
            <div className="panel__row">
              <span className="panel__label">{t('panel.source')}</span>
              <span>{sourceNode?.label ?? edge.source}</span>
            </div>
            <div className="panel__row">
              <span className="panel__label">{t('panel.target')}</span>
              <span>{targetNode?.label ?? edge.target}</span>
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="edge-style">
                {t('panel.lineStyle')}
              </label>
              <select
                id="edge-style"
                className="panel__select"
                value={edge.animated ? 'dashed' : 'solid'}
                onChange={(e) =>
                  execute(
                    new UpdateEdgeCommand(storeApi, selectedEdgeId, {
                      animated: e.target.value === 'dashed',
                    }),
                  )
                }
              >
                <option value="solid">{t('panel.solid')}</option>
                <option value="dashed">{t('panel.dashed')}</option>
              </select>
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="edge-color">
                {t('panel.color')}
              </label>
              <input
                id="edge-color"
                className="panel__color-input"
                type="color"
                value={edge.color ?? '#888888'}
                onChange={(e) =>
                  execute(
                    new UpdateEdgeCommand(storeApi, selectedEdgeId, { color: e.target.value }),
                  )
                }
              />
            </div>
          </div>

          <TextStyleEditor
            textStyle={edge.textStyle}
            onChange={(updates) =>
              execute(
                new UpdateEdgeCommand(storeApi, selectedEdgeId, {
                  textStyle: { ...edge.textStyle, ...updates },
                }),
              )
            }
          />

          {edge.controlPoints && edge.controlPoints.length > 0 && (
            <div className="panel__section">
              <div className="panel__section-title">{t('panel.waypoints')}</div>
              <div className="panel__stat">
                <span className="panel__label">
                  {t('panel.waypointCount', { count: edge.controlPoints.length })}
                </span>
              </div>
              <button
                className="panel__button"
                onClick={() =>
                  execute(
                    new UpdateEdgeCommand(storeApi, selectedEdgeId, {
                      controlPoints: undefined,
                    }),
                  )
                }
              >
                {t('panel.clearWaypoints')}
              </button>
            </div>
          )}

          <div className="panel__section">
            <button
              className="panel__button panel__button--danger"
              onClick={() => {
                execute(new RemoveEdgeCommand(storeApi, selectedEdgeId));
                clearSelection();
              }}
              aria-label={t('panel.deleteEdge')}
            >
              {t('panel.deleteEdge')}
            </button>
          </div>
        </>
      );
    }
  }

  // --- 层选中 ---
  if (selectedLayerId) {
    const layer = layers.find((l) => l.id === selectedLayerId);
    if (layer) {
      const nodeCount = nodes.filter((n) => n.layerId === selectedLayerId).length;
      return (
        <>
          <div className="panel__header">{t('panel.layerProperties')}</div>
          <div className="panel__section">
            <div className="panel__row">
              <label className="panel__label" htmlFor="layer-name">
                {t('panel.name')}
              </label>
              <input
                id="layer-name"
                className="panel__input"
                type="text"
                value={layer.label}
                onChange={(e) =>
                  execute(
                    new UpdateLayerCommand(storeApi, selectedLayerId, { label: e.target.value }),
                  )
                }
              />
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="layer-color">
                {t('panel.color')}
              </label>
              <input
                id="layer-color"
                className="panel__color-input"
                type="color"
                value={layer.color}
                onChange={(e) =>
                  execute(
                    new UpdateLayerCommand(storeApi, selectedLayerId, { color: e.target.value }),
                  )
                }
              />
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="layer-opacity">
                {t('panel.opacity')}
              </label>
              <input
                id="layer-opacity"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={layer.opacity}
                onChange={(e) =>
                  execute(
                    new UpdateLayerCommand(storeApi, selectedLayerId, {
                      opacity: parseFloat(e.target.value),
                    }),
                  )
                }
              />
              <span aria-hidden="true">{layer.opacity.toFixed(2)}</span>
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="layer-visible">
                {t('panel.visible')}
              </label>
              <input
                id="layer-visible"
                type="checkbox"
                checked={layer.visible ?? true}
                onChange={(e) =>
                  execute(
                    new UpdateLayerCommand(storeApi, selectedLayerId, {
                      visible: e.target.checked,
                    }),
                  )
                }
              />
            </div>
            <div className="panel__row">
              <label className="panel__label" htmlFor="layer-locked">
                {t('panel.locked')}
              </label>
              <input
                id="layer-locked"
                type="checkbox"
                checked={layer.locked ?? false}
                onChange={(e) =>
                  execute(
                    new UpdateLayerCommand(storeApi, selectedLayerId, { locked: e.target.checked }),
                  )
                }
              />
            </div>
            <div className="panel__stat">
              <span className="panel__label">{t('panel.nodes')}</span>
              <span className="panel__stat-value">{nodeCount}</span>
            </div>
          </div>

          {!is2D && (
            <div className="panel__section">
              <div className="panel__section-title">{t('panel.order')}</div>
              {(() => {
                // 按 effective Y 排序（非 zIndex），确保"上移/下移"与视觉方向一致
                // positionVersion 订阅确保坐标变化时重渲染此排序
                void positionVersion;
                const effPositions = storeApi.getState().getEffectiveLayerPositions();
                const sorted = [...layers].sort((a, b) => {
                  const ya = effPositions.get(a.id)?.y ?? 0;
                  const yb = effPositions.get(b.id)?.y ?? 0;
                  return ya - yb;
                });
                const currentIndex = sorted.findIndex((l) => l.id === selectedLayerId);
                const isHighest = currentIndex === sorted.length - 1;
                const isLowest = currentIndex === 0;
                return (
                  <>
                    <button
                      className="panel__button"
                      disabled={isHighest}
                      onClick={() => {
                        const above = sorted[currentIndex + 1];
                        if (above) {
                          execute(new SwapLayerOrderCommand(storeApi, selectedLayerId, above.id));
                        }
                      }}
                    >
                      {t('panel.moveUp')}
                    </button>
                    <button
                      className="panel__button"
                      disabled={isLowest}
                      onClick={() => {
                        const below = sorted[currentIndex - 1];
                        if (below) {
                          execute(new SwapLayerOrderCommand(storeApi, selectedLayerId, below.id));
                        }
                      }}
                    >
                      {t('panel.moveDown')}
                    </button>
                  </>
                );
              })()}
            </div>
          )}

          <TextStyleEditor
            textStyle={layer.textStyle}
            onChange={(updates) =>
              execute(
                new UpdateLayerCommand(storeApi, selectedLayerId, {
                  textStyle: { ...layer.textStyle, ...updates },
                }),
              )
            }
          />

          <div className="panel__section">
            <button
              className="panel__button panel__button--danger"
              onClick={() => {
                execute(new RemoveLayerCommand(storeApi, selectedLayerId));
                clearSelection();
              }}
              aria-label={t('panel.deleteLayer')}
            >
              {t('panel.deleteLayer')}
            </button>
          </div>
        </>
      );
    }
  }

  // --- 默认：图信息 ---
  return (
    <>
      <div className="panel__header">{t('panel.graphInfo')}</div>
      <div className="panel__section">
        <div className="panel__section-title">{t('panel.statistics')}</div>
        <div className="panel__stat">
          <span className="panel__label">{t('panel.nodes')}</span>
          <span className="panel__stat-value">{nodes.length}</span>
        </div>
        <div className="panel__stat">
          <span className="panel__label">{t('panel.edges')}</span>
          <span className="panel__stat-value">{edges.length}</span>
        </div>
        <div className="panel__stat">
          <span className="panel__label">{t('panel.layers')}</span>
          <span className="panel__stat-value">{layers.length}</span>
        </div>
      </div>
      <div className="panel__section">
        <div className="panel__section-title">{t('panel.layers')}</div>
        {layers.map((layer) => (
          <div
            key={layer.id}
            className="panel__row"
            style={{ cursor: 'pointer' }}
            onClick={() => selectLayer(layer.id)}
          >
            <span>{layer.label}</span>
          </div>
        ))}
      </div>
    </>
  );
}
