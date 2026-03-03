import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StatusBar } from '../../components/editor/StatusBar';

// Mock react-i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
}));

// Mock layouts
vi.mock('../../layouts', () => ({
  listLayouts: () => ['hierarchical', 'force-directed'],
}));

const mockSetSnapToGrid = vi.fn();
const mockSetActiveLayout = vi.fn();

const mockStoreState: Record<string, unknown> = {
  nodes: [],
  edges: [],
  layers: [],
  activeTool: 'select',
  pendingPlaceShape: null,
  selectedNodeIds: new Set<string>(),
  snapToGrid: false,
  setSnapToGrid: mockSetSnapToGrid,
  activeLayout: 'hierarchical',
  setActiveLayout: mockSetActiveLayout,
  viewMode: '3d',
};

vi.mock('../../store', () => ({
  useFlowStore: (selector: (state: Record<string, unknown>) => unknown) => selector(mockStoreState),
}));

describe('StatusBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStoreState.nodes = [];
    mockStoreState.edges = [];
    mockStoreState.layers = [];
    mockStoreState.activeTool = 'select';
    mockStoreState.pendingPlaceShape = null;
    mockStoreState.selectedNodeIds = new Set<string>();
    mockStoreState.snapToGrid = false;
    mockStoreState.viewMode = '3d';
  });

  it('should render node/edge/layer counts', () => {
    mockStoreState.nodes = [{ id: 'n1' }, { id: 'n2' }];
    mockStoreState.edges = [{ id: 'e1' }];
    mockStoreState.layers = [{ id: 'l1' }, { id: 'l2' }, { id: 'l3' }];

    render(<StatusBar />);

    expect(screen.getByText(/statusbar\.nodes.*2/)).toBeInTheDocument();
    expect(screen.getByText(/statusbar\.edges.*1/)).toBeInTheDocument();
    expect(screen.getByText(/statusbar\.layers.*3/)).toBeInTheDocument();
  });

  it('should display current active tool', () => {
    mockStoreState.activeTool = 'add-edge';
    render(<StatusBar />);

    expect(screen.getByText(/statusbar\.tool.*toolbar\.addEdge/)).toBeInTheDocument();
  });

  it('should display waypoint hint when waypoint tool is active', () => {
    mockStoreState.activeTool = 'waypoint';
    render(<StatusBar />);

    expect(screen.getByText('statusbar.waypointHint')).toBeInTheDocument();
  });

  // --- View mode indicator ---

  it('should display "3D" indicator in 3D mode', () => {
    mockStoreState.viewMode = '3d';
    render(<StatusBar />);

    expect(screen.getByText('3D')).toBeInTheDocument();
  });

  it('should display "2D" indicator in 2D mode', () => {
    mockStoreState.viewMode = '2d';
    render(<StatusBar />);

    expect(screen.getByText('2D')).toBeInTheDocument();
  });

  // --- Cross-layer hint in 2D/3D ---

  it('should show crossLayerHint in 3D mode when nodes are selected', () => {
    mockStoreState.viewMode = '3d';
    mockStoreState.activeTool = 'select';
    mockStoreState.selectedNodeIds = new Set(['n1']);
    render(<StatusBar />);

    expect(screen.getByText('statusbar.crossLayerHint')).toBeInTheDocument();
  });

  it('should NOT show crossLayerHint in 2D mode even when nodes are selected', () => {
    mockStoreState.viewMode = '2d';
    mockStoreState.activeTool = 'select';
    mockStoreState.selectedNodeIds = new Set(['n1']);
    render(<StatusBar />);

    expect(screen.queryByText('statusbar.crossLayerHint')).not.toBeInTheDocument();
  });

  it('should NOT show crossLayerHint in 3D mode when no nodes are selected', () => {
    mockStoreState.viewMode = '3d';
    mockStoreState.activeTool = 'select';
    mockStoreState.selectedNodeIds = new Set<string>();
    render(<StatusBar />);

    expect(screen.queryByText('statusbar.crossLayerHint')).not.toBeInTheDocument();
  });

  // --- Snap to grid button ---

  it('should toggle snap-to-grid when button is clicked', () => {
    mockStoreState.snapToGrid = false;
    render(<StatusBar />);

    const snapBtn = screen.getByRole('button', { name: 'statusbar.snapToGrid' });
    fireEvent.click(snapBtn);

    expect(mockSetSnapToGrid).toHaveBeenCalledWith(true);
  });

  it('should show active style when snap-to-grid is enabled', () => {
    mockStoreState.snapToGrid = true;
    render(<StatusBar />);

    const snapBtn = screen.getByRole('button', { name: 'statusbar.snapToGrid' });
    expect(snapBtn.className).toContain('statusbar__snap-btn--active');
  });

  // --- Layout select ---

  it('should render layout select with available layouts', () => {
    render(<StatusBar />);

    const select = screen.getByRole('combobox', { name: 'statusbar.layout' });
    expect(select).toBeInTheDocument();
    expect(select).toHaveValue('hierarchical');
  });

  it('should call setActiveLayout when layout is changed', () => {
    render(<StatusBar />);

    const select = screen.getByRole('combobox', { name: 'statusbar.layout' });
    fireEvent.change(select, { target: { value: 'force-directed' } });

    expect(mockSetActiveLayout).toHaveBeenCalledWith('force-directed');
  });

  // --- Pending place shape hint ---

  it('should show placement hint when pendingPlaceShape is set', () => {
    mockStoreState.pendingPlaceShape = 'box';
    render(<StatusBar />);

    expect(screen.getByText(/statusbar\.clickToPlace/)).toBeInTheDocument();
  });

  it('should not show placement hint when pendingPlaceShape is null', () => {
    mockStoreState.pendingPlaceShape = null;
    render(<StatusBar />);

    expect(screen.queryByText(/statusbar\.clickToPlace/)).not.toBeInTheDocument();
  });
});
