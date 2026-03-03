import type { StateCreator } from 'zustand';

export type AppView = 'loading' | 'project-list' | 'editor' | 'viewer';

export interface AppSlice {
  appView: AppView;
  dbReady: boolean;
  currentProjectId: string | null;
  currentProjectName: string | null;
  currentGraphId: string | null;
  isDirty: boolean;
  isSaving: boolean;
  lastSavedAt: number | null;
  hasCompletedOnboarding: boolean;

  setDbReady: (ready: boolean) => void;
  navigateToProjectList: () => void;
  openProject: (projectId: string, projectName: string, graphId: string) => void;
  openViewer: (graphId: string) => void;
  setDirty: (dirty: boolean) => void;
  setSaving: (saving: boolean) => void;
  setLastSavedAt: (timestamp: number) => void;
  setOnboardingCompleted: (completed: boolean) => void;
}

export const createAppSlice: StateCreator<AppSlice, [], [], AppSlice> = (set) => ({
  appView: 'loading',
  dbReady: false,
  currentProjectId: null,
  currentProjectName: null,
  currentGraphId: null,
  isDirty: false,
  isSaving: false,
  lastSavedAt: null,
  hasCompletedOnboarding:
    localStorage.getItem('zedlo:onboarding-completed') === 'true' ||
    localStorage.getItem('spaceflow:onboarding-completed') === 'true',

  setDbReady: (ready) => set({ dbReady: ready, appView: ready ? 'project-list' : 'loading' }),
  navigateToProjectList: () =>
    set({
      appView: 'project-list',
      currentProjectId: null,
      currentProjectName: null,
      currentGraphId: null,
      isDirty: false,
      isSaving: false,
    }),
  openProject: (projectId, projectName, graphId) =>
    set({
      appView: 'editor',
      currentProjectId: projectId,
      currentProjectName: projectName,
      currentGraphId: graphId,
      isDirty: false,
      lastSavedAt: null,
    }),
  openViewer: (graphId) =>
    set({
      appView: 'viewer',
      currentProjectId: null,
      currentProjectName: null,
      currentGraphId: graphId,
      isDirty: false,
    }),
  setDirty: (dirty) => set({ isDirty: dirty }),
  setSaving: (saving) => set({ isSaving: saving }),
  setLastSavedAt: (timestamp) => set({ lastSavedAt: timestamp, isDirty: false }),
  setOnboardingCompleted: (completed) => {
    localStorage.setItem('zedlo:onboarding-completed', String(completed));
    set({ hasCompletedOnboarding: completed });
  },
});
