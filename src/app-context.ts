import { createContext, useContext } from 'react';
import type { AppSettings, BootstrapData } from '../shared/types';

export type PageKey =
  | 'dashboard'
  | 'tasks'
  | 'activity'
  | 'focus'
  | 'habits'
  | 'calendar'
  | 'learning'
  | 'projects'
  | 'analytics'
  | 'settings';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface AppContextValue {
  bootstrap: BootstrapData;
  settings: AppSettings;
  page: PageKey;
  navigate: (page: PageKey) => void;
  refreshToken: number;
  refresh: () => void;
  toast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('AppContext belum tersedia.');
  return context;
}
