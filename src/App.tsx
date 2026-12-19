import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppSettings, BootstrapData } from '../shared/types';
import type { ConfirmOptions, PageKey } from './app-context';
import { AppContext } from './app-context';
import { Icon } from './components/Icon';
import type { IconName } from './components/Icon';
import { Button, Modal } from './components/ui';
import { Dashboard } from './pages/Dashboard';
import { Tasks } from './pages/Tasks';
import { ActivityPage } from './pages/Activity';
import { FocusPage } from './pages/Focus';
import { Habits } from './pages/Habits';
import { CalendarPage } from './pages/CalendarPage';
import { Learning } from './pages/Learning';
import { Projects } from './pages/Projects';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';
import { cx, errorText, fmtClock, initials, secondsSince } from './utils';
import { useAsync, useDocumentTitle, useNow } from './hooks';

const PAGE_LABELS: Record<PageKey, string> = {
  dashboard: 'Dashboard',
  tasks: 'Tasks',
  activity: 'Activity Tracker',
  focus: 'Focus',
  habits: 'Habits',
  calendar: 'Calendar',
  learning: 'Learning',
  projects: 'Projects',
  analytics: 'Analytics',
  settings: 'Settings',
};

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ page: PageKey; label: string; icon: IconName }>;
}> = [
  {
    label: 'Overview',
    items: [{ page: 'dashboard', label: 'Dashboard', icon: 'dashboard' }],
  },
  {
    label: 'Produktivitas',
    items: [
      { page: 'tasks', label: 'Tasks', icon: 'tasks' },
      { page: 'activity', label: 'Activity', icon: 'activity' },
      { page: 'focus', label: 'Focus', icon: 'focus' },
      { page: 'calendar', label: 'Calendar', icon: 'calendar' },
    ],
  },
  {
    label: 'Pertumbuhan',
    items: [
      { page: 'habits', label: 'Habits', icon: 'habits' },
      { page: 'learning', label: 'Learning', icon: 'learning' },
      { page: 'projects', label: 'Projects', icon: 'projects' },
    ],
  },
  {
    label: 'Evaluasi',
    items: [
      { page: 'analytics', label: 'Analytics', icon: 'analytics' },
      { page: 'settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

const ALL_PAGES = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.page));

function pageFromHash(): PageKey {
  const value = window.location.hash.replace(/^#\/?/, '');
  return (ALL_PAGES as string[]).includes(value) ? (value as PageKey) : 'dashboard';
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

function FocusStrip({ refreshToken, onOpen }: { refreshToken: number; onOpen: () => void }) {
  const focus = useAsync(() => window.lifeos.focus.active(), [refreshToken]);
  const timer = useAsync(() => window.lifeos.activities.active(), [refreshToken]);
  const now = useNow(1000, Boolean(focus.data || timer.data));

  if (focus.data) {
    const elapsed = Math.max(0, Math.floor((now - new Date(focus.data.startedAt).getTime()) / 1000));
    const remaining = focus.data.plannedSeconds > 0 ? Math.max(0, focus.data.plannedSeconds - elapsed) : 0;
    return (
      <button className="focus-strip" onClick={onOpen} title="Buka Focus">
        <span className="focus-strip-label">
          <Icon name="target" size={12} /> Focus berjalan
        </span>
        <span className="focus-strip-title">
          {focus.data.taskTitle ?? focus.data.mode.replace('_', ' ')}
        </span>
        <span className="focus-strip-time">
          {focus.data.plannedSeconds > 0 ? fmtClock(remaining) : fmtClock(elapsed)}
        </span>
      </button>
    );
  }

  if (timer.data) {
    const elapsed = secondsSince(timer.data.startedAt);
    return (
      <button className="focus-strip" onClick={onOpen} title="Activity tracker berjalan">
        <span className="focus-strip-label">
          <Icon name="activity" size={12} /> Aktivitas berjalan
        </span>
        <span className="focus-strip-title">{timer.data.name}</span>
        <span className="focus-strip-time">{fmtClock(elapsed)}</span>
      </button>
    );
  }

  return (
    <button className="focus-strip" onClick={onOpen} title="Mulai fokus">
      <span className="focus-strip-label">
        <Icon name="target" size={12} /> Siap fokus
      </span>
      <span className="focus-strip-title">Mulai sesi fokus</span>
      <span className="focus-strip-time idle">25:00</span>
    </button>
  );
}

export function App() {
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState<PageKey>(() => pageFromHash());
  const [refreshToken, setRefreshToken] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);
  const toastId = useMemo(() => ({ current: 0 }), []);

  useDocumentTitle(PAGE_LABELS[page]);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await window.lifeos.meta.get();
      setBootstrap(data);
      setSettings(data.settings);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorText(error));
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const onHashChange = () => setPage(pageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (settings) document.documentElement.dataset.theme = settings.theme;
  }, [settings]);

  const navigate = useCallback((next: PageKey) => {
    window.location.hash = `/${next}`;
    setPage(next);
  }, []);

  const refresh = useCallback(() => {
    setRefreshToken((value) => value + 1);
    void loadBootstrap();
  }, [loadBootstrap]);

  const toast = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'success') => {
      toastId.current += 1;
      const id = toastId.current;
      setToasts((current) => [...current, { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== id));
      }, 4200);
    },
    [toastId],
  );

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setConfirmState({ options, resolve });
      }),
    [],
  );

  const closeConfirm = useCallback(
    (value: boolean) => {
      if (!confirmState) return;
      confirmState.resolve(value);
      setConfirmState(null);
    },
    [confirmState],
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      try {
        const next = await window.lifeos.settings.update(patch);
        setSettings(next);
        setBootstrap((current) => (current ? { ...current, settings: next } : current));
      } catch (error) {
        toast(errorText(error), 'error');
        throw error;
      }
    },
    [toast],
  );

  if (!bootstrap || !settings) {
    return (
      <div className="loading-screen">
        {loadError ? (
          <>
            <div className="error-banner" style={{ maxWidth: 480 }}>
              <Icon name="alert" size={16} />
              <span>{loadError}</span>
            </div>
            <Button icon="refresh" onClick={() => void loadBootstrap()}>
              Coba lagi
            </Button>
          </>
        ) : (
          <>
            <div className="spinner" />
            <div>Menyiapkan LifeOS…</div>
          </>
        )}
      </div>
    );
  }

  const contextValue = {
    bootstrap,
    settings,
    page,
    navigate,
    refreshToken,
    refresh,
    toast,
    confirm,
    updateSettings,
  };

  return (
    <AppContext.Provider value={contextValue}>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">
              <Icon name="layers" size={19} />
            </div>
            <div className="brand-text">
              <div className="brand-name">LifeOS</div>
              <div className="brand-sub">Personal control</div>
            </div>
          </div>

          <nav className="nav">
            {NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="nav-section">{group.label}</div>
                {group.items.map((item) => (
                  <button
                    key={item.page}
                    className={cx('nav-item', page === item.page && 'active')}
                    onClick={() => navigate(item.page)}
                    title={item.label}
                  >
                    <Icon name={item.icon} size={18} />
                    <span className="nav-label">{item.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="sidebar-footer">
            <FocusStrip refreshToken={refreshToken} onOpen={() => navigate('focus')} />
            <div className="sidebar-user">
              <div className="avatar">{initials(settings.profileName)}</div>
              <div>
                <div className="sidebar-user-name">{settings.profileName}</div>
                <div className="sidebar-user-meta">Workspace lokal</div>
              </div>
              <button
                className="icon-btn"
                title={settings.theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
                onClick={() =>
                  void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                }
              >
                <Icon name={settings.theme === 'dark' ? 'sun' : 'moon'} size={15} />
              </button>
            </div>
          </div>
        </aside>

        <main className="main">
          <div className="content">
            <div className="content-inner">
              {page === 'dashboard' ? <Dashboard /> : null}
              {page === 'tasks' ? <Tasks /> : null}
              {page === 'activity' ? <ActivityPage /> : null}
              {page === 'focus' ? <FocusPage /> : null}
              {page === 'habits' ? <Habits /> : null}
              {page === 'calendar' ? <CalendarPage /> : null}
              {page === 'learning' ? <Learning /> : null}
              {page === 'projects' ? <Projects /> : null}
              {page === 'analytics' ? <AnalyticsPage /> : null}
              {page === 'settings' ? <SettingsPage /> : null}
            </div>
          </div>
        </main>
      </div>

      <div className="toast-stack">
        {toasts.map((item) => (
          <div
            className={cx('toast', item.tone === 'success' && 'success', item.tone === 'error' && 'error')}
            key={item.id}
          >
            <Icon
              name={item.tone === 'error' ? 'xCircle' : item.tone === 'success' ? 'checkCircle' : 'info'}
              size={16}
            />
            <div className="toast-body">{item.message}</div>
          </div>
        ))}
      </div>

      {confirmState ? (
        <Modal
          size="narrow"
          title={confirmState.options.title}
          onClose={() => closeConfirm(false)}
          footer={
            <>
              <Button onClick={() => closeConfirm(false)}>
                {confirmState.options.cancelLabel ?? 'Batal'}
              </Button>
              <Button
                variant={confirmState.options.danger ? 'danger' : 'primary'}
                onClick={() => closeConfirm(true)}
              >
                {confirmState.options.confirmLabel ?? 'Lanjutkan'}
              </Button>
            </>
          }
        >
          <div className="small soft" style={{ lineHeight: 1.6 }}>
            {confirmState.options.message}
          </div>
        </Modal>
      ) : null}
    </AppContext.Provider>
  );
}
