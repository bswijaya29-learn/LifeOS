import type { DatabaseSync } from 'node:sqlite';
import type { AppSettings, Category } from '../../shared/types';
import { getSettings, plainList } from '../lib/util';
import { schemaVersion } from '../db';

export interface BootstrapData {
  categories: Category[];
  courses: Array<{ id: number; name: string; color: string }>;
  projects: Array<{ id: number; name: string }>;
  skills: Array<{ id: number; name: string; roadmap: string }>;
  tasks: Array<{ id: number; title: string }>;
  tags: string[];
  settings: AppSettings;
  schemaVersion: number;
}

export function getBootstrap(db: DatabaseSync): BootstrapData {
  return {
    categories: plainList<Category>(
      db.prepare('SELECT id, name, color, position FROM categories ORDER BY position').all(),
    ),
    courses: plainList<{ id: number; name: string; color: string }>(
      db.prepare('SELECT id, name, color FROM courses ORDER BY name').all(),
    ),
    projects: plainList<{ id: number; name: string }>(
      db.prepare("SELECT id, name FROM projects WHERE status != 'archived' ORDER BY name").all(),
    ),
    skills: plainList<{ id: number; name: string; roadmap: string }>(
      db.prepare('SELECT id, name, roadmap FROM skills ORDER BY roadmap, position').all(),
    ),
    tasks: plainList<{ id: number; title: string }>(
      db
        .prepare(
          "SELECT id, title FROM tasks WHERE status != 'completed' AND archived = 0 ORDER BY deadline IS NULL, deadline LIMIT 200",
        )
        .all(),
    ),
    tags: (
      db.prepare('SELECT name FROM tags ORDER BY name').all() as Array<{ name: string }>
    ).map((row) => row.name),
    settings: getSettings(db),
    schemaVersion: schemaVersion(),
  };
}

export function listCategories(db: DatabaseSync): Category[] {
  return plainList<Category>(
    db.prepare('SELECT id, name, color, position FROM categories ORDER BY position').all(),
  );
}
