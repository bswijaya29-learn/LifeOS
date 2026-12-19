/// <reference types="vite/client" />
import type { LifeOsApi } from '../shared/api';

declare global {
  interface Window {
    lifeos: LifeOsApi;
  }
}

export {};
