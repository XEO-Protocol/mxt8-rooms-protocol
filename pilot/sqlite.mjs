import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { setupRegistry } from '../runtime/registry.mjs';

export function openPilotStore() {
  const folder = resolve(process.env.MXT8_PILOT_DATA || '.pilot');
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  return openRegistry(resolve(folder, 'places.sqlite'));
}

export function openRegistry(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  sqlite.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL');
  const db = {
    rows: (sql, ...args) => sqlite.prepare(sql).all(...args),
    run: (sql, ...args) => sqlite.prepare(sql).run(...args),
    atomic(fn) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const result = fn();
        sqlite.exec('COMMIT');
        return result;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    close: () => sqlite.close(),
  };
  setupRegistry(db);
  return db;
}
