import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useFlowStore } from './store';
import { initDatabase } from './db';
import { EditorPage } from './components/EditorPage';
import { ViewerPage } from './components/ViewerPage';
import { ProjectListPage } from './components/project/ProjectListPage';
import { ToastContainer } from './components/Toast';
import './components/project/project.css';

export default function App() {
  const { t } = useTranslation();
  const appView = useFlowStore((s) => s.appView);
  const setDbReady = useFlowStore((s) => s.setDbReady);
  const openViewer = useFlowStore((s) => s.openViewer);
  const addToast = useFlowStore((s) => s.addToast);

  useEffect(() => {
    initDatabase()
      .then(() => {
        setDbReady(true);
        // 检测 URL 参数进入 viewer 模式
        const params = new URLSearchParams(window.location.search);
        const mode = params.get('mode');
        const graphId = params.get('graph');
        if (mode === 'view' && graphId) {
          openViewer(graphId);
        }
      })
      .catch((err: unknown) => {
        console.error('数据库初始化失败:', err);
        addToast('error', t('toast.dbInitFailed'));
      });
  }, [setDbReady, openViewer, addToast, t]);

  let content;
  if (appView === 'loading') {
    content = (
      <div className="app-loading">
        <div className="app-loading__spinner" />
        <span className="app-loading__text">{t('app.loading')}</span>
      </div>
    );
  } else if (appView === 'project-list') {
    content = <ProjectListPage />;
  } else if (appView === 'viewer') {
    content = <ViewerPage />;
  } else {
    content = <EditorPage />;
  }

  return (
    <>
      {content}
      <ToastContainer />
    </>
  );
}
