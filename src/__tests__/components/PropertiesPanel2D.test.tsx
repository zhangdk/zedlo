import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PropertiesPanel } from '../../components/editor/PropertiesPanel';

// Mock react-i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
}));

// Mock shapes
vi.mock('../../shapes', () => ({
  listShapes: () => ['box', 'sphere', 'cylinder', 'diamond'],
}));

// Mock commands — just need constructors that don't throw
vi.mock('../../commands', () => ({
  UpdateNodeCommand: vi.fn(),
  RemoveNodeCommand: vi.fn(),
  UpdateEdgeCommand: vi.fn(),
  RemoveEdgeCommand: vi.fn(),
  UpdateLayerCommand: vi.fn(),
  RemoveLayerCommand: vi.fn(),
  CompoundCommand: vi.fn(),
  MoveNodeCommand: vi.fn(),
  SwapLayerOrderCommand: vi.fn(),
}));

// Mock font service
vi.mock('../../services/fontService', () => ({
  getWebFonts: () => [],
  getSystemFonts: () => [],
  getDefaultFamily: () => 'sans-serif',
  getFontUrl: () => null,
  isSystemFontsSupported: () => false,
  loadSystemFonts: vi.fn(async () => []),
  ensureFontLoaded: vi.fn(async () => {}),
  preloadFont: vi.fn(async () => true),
}));

// Mock types — resolveTextStyle
vi.mock('../../types', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    resolveTextStyle: (ts?: unknown) => ({
      fontFamily: '',
      fontSize: 12,
      bold: false,
      italic: false,
      fontColor: '#ffffff',
      textAlign: 'center' as const,
      ...(ts as object),
    }),
  };
});

const mockExecute = vi.fn();
const mockClearSelection = vi.fn();
const mockSelectLayer = vi.fn();

const mockStoreState: Record<string, unknown> = {
  selectedNodeIds: new Set<string>(),
  selectedEdgeId: null,
  selectedLayerId: null,
  nodes: [],
  edges: [],
  layers: [],
  clearSelection: mockClearSelection,
  selectLayer: mockSelectLayer,
  positionVersion: 0,
  execute: mockExecute,
  viewMode: '3d',
};

const mockStoreApi = {
  getState: () => ({
    ...mockStoreState,
    getEffectiveLayerPositions: () =>
      new Map([
        ['layer-1', { x: 0, y: 0, z: 0 }],
        ['layer-2', { x: 0, y: 3, z: 0 }],
      ]),
    getEffectiveNodePositions: () => new Map([['n1', { x: 0, y: 0, z: 0 }]]),
  }),
};

vi.mock('../../store', () => ({
  useFlowStore: (selector: (state: Record<string, unknown>) => unknown) => selector(mockStoreState),
  useFlowStoreApi: () => mockStoreApi,
}));

describe('PropertiesPanel — 2D mode adaptations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStoreState.selectedNodeIds = new Set<string>();
    mockStoreState.selectedEdgeId = null;
    mockStoreState.selectedLayerId = null;
    mockStoreState.viewMode = '3d';
    mockStoreState.nodes = [];
    mockStoreState.edges = [];
    mockStoreState.layers = [
      { id: 'layer-1', label: 'Layer 1', zIndex: 0, color: '#6366f1', opacity: 0.15 },
      { id: 'layer-2', label: 'Layer 2', zIndex: 1, color: '#6366f1', opacity: 0.15 },
    ];
  });

  // --- Node: height visibility ---

  it('should show height input in 3D mode', () => {
    mockStoreState.viewMode = '3d';
    mockStoreState.selectedNodeIds = new Set(['n1']);
    mockStoreState.nodes = [
      { id: 'n1', label: 'Node 1', layerId: 'layer-1', shape: 'box', color: '#4a90d9' },
    ];

    render(<PropertiesPanel />);

    expect(screen.getByLabelText('panel.height')).toBeInTheDocument();
  });

  it('should hide height input in 2D mode', () => {
    mockStoreState.viewMode = '2d';
    mockStoreState.selectedNodeIds = new Set(['n1']);
    mockStoreState.nodes = [
      { id: 'n1', label: 'Node 1', layerId: 'layer-1', shape: 'box', color: '#4a90d9' },
    ];

    render(<PropertiesPanel />);

    expect(screen.queryByLabelText('panel.height')).not.toBeInTheDocument();
  });

  it('should still show width and depth inputs in 2D mode', () => {
    mockStoreState.viewMode = '2d';
    mockStoreState.selectedNodeIds = new Set(['n1']);
    mockStoreState.nodes = [
      { id: 'n1', label: 'Node 1', layerId: 'layer-1', shape: 'box', color: '#4a90d9' },
    ];

    render(<PropertiesPanel />);

    expect(screen.getByLabelText('panel.width')).toBeInTheDocument();
    expect(screen.getByLabelText('panel.depth')).toBeInTheDocument();
  });

  // --- Layer: order buttons visibility ---

  it('should show layer order buttons in 3D mode', () => {
    mockStoreState.viewMode = '3d';
    mockStoreState.selectedLayerId = 'layer-1';

    render(<PropertiesPanel />);

    expect(screen.getByText('panel.moveUp')).toBeInTheDocument();
    expect(screen.getByText('panel.moveDown')).toBeInTheDocument();
  });

  it('should hide layer order buttons in 2D mode', () => {
    mockStoreState.viewMode = '2d';
    mockStoreState.selectedLayerId = 'layer-1';

    render(<PropertiesPanel />);

    expect(screen.queryByText('panel.moveUp')).not.toBeInTheDocument();
    expect(screen.queryByText('panel.moveDown')).not.toBeInTheDocument();
  });

  it('should still show layer properties (name, color, opacity) in 2D mode', () => {
    mockStoreState.viewMode = '2d';
    mockStoreState.selectedLayerId = 'layer-1';

    render(<PropertiesPanel />);

    expect(screen.getByLabelText('panel.name')).toBeInTheDocument();
    expect(screen.getByLabelText('panel.color')).toBeInTheDocument();
    expect(screen.getByLabelText('panel.opacity')).toBeInTheDocument();
  });
});
