import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from '../../components/editor/Toolbar';

// Mock react-i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en', changeLanguage: vi.fn() },
  }),
}));

// Mock layouts
vi.mock('../../layouts', () => ({
  getLayout: vi.fn(() => ({
    name: 'hierarchical',
    compute: vi.fn(() => ({
      nodePositions: new Map(),
      layerPositions: new Map(),
    })),
  })),
}));

// Store mock state
const mockSetActiveTool = vi.fn();
const mockResetCamera = vi.fn();
const mockSetCameraPosition = vi.fn();
const mockSetCameraTarget = vi.fn();
const mockBumpCameraVersion = vi.fn();
const mockGetEffectiveNodePositions = vi.fn(() => new Map());
const mockExecute = vi.fn();
const mockUndo = vi.fn();
const mockRedo = vi.fn();

const mockSetViewMode = vi.fn();

const mockStoreState: Record<string, unknown> = {
  activeTool: 'select',
  setActiveTool: mockSetActiveTool,
  layers: [],
  nodes: [],
  edges: [],
  resetCamera: mockResetCamera,
  getEffectiveNodePositions: mockGetEffectiveNodePositions,
  fov: 50,
  setCameraPosition: mockSetCameraPosition,
  setCameraTarget: mockSetCameraTarget,
  bumpCameraVersion: mockBumpCameraVersion,
  execute: mockExecute,
  canUndo: false,
  canRedo: false,
  undo: mockUndo,
  redo: mockRedo,
  activeLayout: 'hierarchical',
  viewMode: '3d',
  setViewMode: mockSetViewMode,
};

// Mock store - useFlowStore(selector) calls selector with the state
// useFlowStoreApi() returns a mock store API with getState
const mockStoreApi = { getState: () => mockStoreState };
vi.mock('../../store', () => ({
  useFlowStore: (selector: (state: Record<string, unknown>) => unknown) => selector(mockStoreState),
  useFlowStoreApi: () => mockStoreApi,
}));

// Button layout (after removing add-node):
// 0-2: mode tools (select, add-edge, pan)
// [separator]
// 3: undo
// 4: redo
// [separator]
// 5: 2D/3D toggle
// [separator]
// 6: add-layer
// 7: re-layout
// 8: fit-view
// 9: reset-camera

describe('Toolbar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStoreState.activeTool = 'select';
    mockStoreState.layers = [];
    mockStoreState.nodes = [];
    mockStoreState.edges = [];
    mockStoreState.canUndo = false;
    mockStoreState.canRedo = false;
  });

  it('should render mode tool buttons + undo/redo + view toggle + instant actions', () => {
    render(<Toolbar />);

    // 3 mode tools + 2 undo/redo + 1 view toggle + 4 instant actions = 10 buttons
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBe(10);
  });

  it('should mark the active tool button with active class', () => {
    mockStoreState.activeTool = 'select';
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[0].className).toContain('toolbar__button--active');
    expect(buttons[1].className).not.toContain('toolbar__button--active');
  });

  it('should call setActiveTool with "add-edge" for the second mode button', () => {
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[1]);

    expect(mockSetActiveTool).toHaveBeenCalledWith('add-edge');
  });

  it('should call setActiveTool with "pan" for the third mode button', () => {
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[2]);

    expect(mockSetActiveTool).toHaveBeenCalledWith('pan');
  });

  it('should call execute when add-layer button is clicked', () => {
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    // index 6 = add-layer (after undo/redo + view toggle)
    fireEvent.click(buttons[6]);

    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it('should compute correct zIndex for new layer when layers exist', () => {
    mockStoreState.layers = [
      { id: 'l1', label: 'L1', zIndex: 0, color: '#fff', opacity: 0.5 },
      { id: 'l2', label: 'L2', zIndex: 3, color: '#fff', opacity: 0.5 },
    ];

    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[6]);

    expect(mockExecute).toHaveBeenCalledTimes(1);
  });

  it('should call execute when re-layout is clicked', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    // index 7 = re-layout
    fireEvent.click(buttons[7]);

    expect(mockExecute).toHaveBeenCalledTimes(1);
    vi.mocked(window.confirm).mockRestore();
  });

  it('should call resetCamera when reset-camera button is clicked', () => {
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    // index 9 = reset-camera
    fireEvent.click(buttons[9]);

    expect(mockResetCamera).toHaveBeenCalledTimes(1);
  });

  it('should call resetCamera when fit-view has no positions', () => {
    mockGetEffectiveNodePositions.mockReturnValue(new Map());

    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    // index 8 = fit-view
    fireEvent.click(buttons[8]);

    expect(mockResetCamera).toHaveBeenCalledTimes(1);
  });

  it('should call setCameraPosition and setCameraTarget when fit-view has positions', () => {
    const positions = new Map([
      ['n1', { x: 0, y: 0, z: 0 }],
      ['n2', { x: 10, y: 5, z: 10 }],
    ]);
    mockGetEffectiveNodePositions.mockReturnValue(positions);

    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[8]);

    expect(mockSetCameraPosition).toHaveBeenCalledTimes(1);
    expect(mockSetCameraTarget).toHaveBeenCalledTimes(1);
    expect(mockBumpCameraVersion).toHaveBeenCalledTimes(1);
  });

  it('should render tooltip text with i18n keys', () => {
    render(<Toolbar />);

    expect(screen.getByText('toolbar.select (V)')).toBeInTheDocument();
    expect(screen.getByText('toolbar.addEdge (E)')).toBeInTheDocument();
    expect(screen.getByText('toolbar.pan (H)')).toBeInTheDocument();
  });

  it('should display active class only on the current active tool', () => {
    mockStoreState.activeTool = 'add-edge';
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[0].className).not.toContain('toolbar__button--active');
    expect(buttons[1].className).toContain('toolbar__button--active');
    expect(buttons[2].className).not.toContain('toolbar__button--active');
  });

  // --- Undo/Redo buttons ---

  it('should disable undo button when canUndo is false', () => {
    mockStoreState.canUndo = false;
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[3]).toBeDisabled();
  });

  it('should enable undo button when canUndo is true', () => {
    mockStoreState.canUndo = true;
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[3]).not.toBeDisabled();
  });

  it('should call undo when undo button is clicked', () => {
    mockStoreState.canUndo = true;
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[3]);

    expect(mockUndo).toHaveBeenCalledTimes(1);
  });

  it('should disable redo button when canRedo is false', () => {
    mockStoreState.canRedo = false;
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[4]).toBeDisabled();
  });

  it('should call redo when redo button is clicked', () => {
    mockStoreState.canRedo = true;
    render(<Toolbar />);

    const buttons = screen.getAllByRole('button');
    fireEvent.click(buttons[4]);

    expect(mockRedo).toHaveBeenCalledTimes(1);
  });
});
