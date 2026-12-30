// src/shared/lib/web-database.ts
// sql.js-based SQLite for web — replaces expo-sqlite's broken OPFS approach.
//
// Everything lives in one in-memory database, but is persisted to IndexedDB in parts:
//   <name>        the whole database file, written once after the Quran content is seeded
//   <name>:user   the user's own rows, rewritten after each change (small)
//   <name>:cache  tafsir fetched from the network
// On open, the user and cache rows replace whatever the database file holds.

import { Asset } from 'expo-asset';
import initSqlJs, { type Database as SqlJsDatabase, type SqlValue } from 'sql.js';

const IDB_NAME = 'sirat_sqljs';
const IDB_STORE = 'databases';
const SAVE_DELAY_MS = 50;

const ROW_GROUPS = {
  user: [
    'user_progress',
    'gamification_state',
    'daily_logs',
    'reading_history',
    'journal_entries',
    'bookmarks',
    'learned_words',
    'completed_lessons',
    'word_reviews',
    'mood_ayahs_seen',
    'family_membership',
  ],
  cache: ['context_cache'],
} as const;

type RowGroup = keyof typeof ROW_GROUPS;
type Row = Record<string, SqlValue>;

interface RowSnapshot {
  version: 1;
  savedAt: string;
  tables: Record<string, Row[]>;
}

const GROUP_NAMES = Object.keys(ROW_GROUPS) as RowGroup[];

const WRITE_TARGET =
  /^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+["`]?(\w+)/i;

function groupWrittenBy(sql: string): RowGroup | null {
  const table = WRITE_TARGET.exec(sql)?.[1]?.toLowerCase();
  if (!table) return null;
  return GROUP_NAMES.find((g) => (ROW_GROUPS[g] as readonly string[]).includes(table)) ?? null;
}

// ── IndexedDB helpers ──────────────────────────────────────────────

let idbPromise: Promise<IDBDatabase> | null = null;

function openIDB(): Promise<IDBDatabase> {
  if (!idbPromise) {
    idbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => {
        // The browser can drop the connection (e.g. storage pressure); reopen next time.
        req.result.onclose = () => { idbPromise = null; };
        resolve(req.result);
      };
      req.onerror = () => {
        idbPromise = null;
        reject(req.error);
      };
    });
  }
  return idbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const req = idb.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function idbWrite(write: (store: IDBObjectStore) => void): Promise<void> {
  const idb = await openIDB();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    write(tx.objectStore(IDB_STORE));
    tx.commit?.(); // don't wait for the callbacks: a page being closed never gets them
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ── WebSQLiteDatabase — same interface as expo-sqlite ──────────────

export interface SQLiteRunResult {
  changes: number;
  lastInsertRowId: number;
}

function flattenParams(params: unknown[]): SqlValue[] {
  // expo-sqlite accepts both fn(sql, a, b) and fn(sql, [a, b])
  return (params.length === 1 && Array.isArray(params[0]) ? params[0] : params) as SqlValue[];
}

export class WebSQLiteDatabase {
  private dirty = new Set<RowGroup>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private inTransaction = false;
  private restored = false; // no saving until the stored rows are loaded, or we'd overwrite them
  private askedToPersist = false;

  constructor(private sqlDb: SqlJsDatabase, private dbName: string) {
    if (typeof window !== 'undefined') {
      // Mobile browsers often kill a hidden tab without any further event.
      document.addEventListener('visibilitychange', this.saveWhenHidden);
      window.addEventListener('pagehide', this.saveNow);
    }
  }

  /** Execute raw SQL (no results). Supports multiple statements separated by `;` */
  async execAsync(sql: string): Promise<void> {
    this.sqlDb.run(sql);
    for (const statement of sql.split(';')) this.markWritten(statement);
  }

  /** Run a single statement with params. Returns changes + lastInsertRowId. */
  async runAsync(sql: string, ...params: unknown[]): Promise<SQLiteRunResult> {
    this.sqlDb.run(sql, flattenParams(params));
    const [changes, lastInsertRowId] = this.sqlDb.exec(
      'SELECT changes(), last_insert_rowid()'
    )[0].values[0] as [number, number];
    this.markWritten(sql);
    return { changes, lastInsertRowId };
  }

  /** Get all rows matching a query. */
  async getAllAsync<T>(sql: string, ...params: unknown[]): Promise<T[]> {
    return this.selectRows<T>(sql, flattenParams(params));
  }

  /** Get first row matching a query, or null. */
  async getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null> {
    const stmt = this.sqlDb.prepare(sql);
    try {
      stmt.bind(flattenParams(params));
      return stmt.step() ? (stmt.getAsObject() as T) : null;
    } finally {
      stmt.free();
    }
  }

  /** Run callback inside a transaction. */
  async withTransactionAsync(callback: () => Promise<void>): Promise<void> {
    this.sqlDb.run('BEGIN TRANSACTION');
    this.inTransaction = true;
    try {
      await callback();
      this.sqlDb.run('COMMIT');
    } catch (err) {
      this.sqlDb.run('ROLLBACK');
      throw err;
    } finally {
      this.inTransaction = false;
      if (this.dirty.size > 0) this.scheduleSave();
    }
  }

  /** Save pending changes and close the database. */
  async closeAsync(): Promise<void> {
    document.removeEventListener('visibilitychange', this.saveWhenHidden);
    window.removeEventListener('pagehide', this.saveNow);
    await this.save();
    this.sqlDb.close();
  }

  /** Persist the whole database file. Slow (20 MB+), so only after seeding content. */
  async saveContent(): Promise<void> {
    const data = this.sqlDb.export();
    await idbWrite((store) => { store.put(data, this.dbName); });
  }

  /**
   * Load the saved user and cache rows. A database file from before the two were
   * stored separately still holds the user's rows, so those are saved on their own.
   */
  async restoreRows(): Promise<void> {
    for (const group of GROUP_NAMES) {
      const snapshot = await idbGet<RowSnapshot>(`${this.dbName}:${group}`);
      if (snapshot) {
        await this.withTransactionAsync(async () => this.replaceRows(group, snapshot));
      } else {
        this.dirty.add(group);
      }
    }
    this.restored = true;
    await this.save();
  }

  private replaceRows(group: RowGroup, snapshot: RowSnapshot): void {
    for (const table of ROW_GROUPS[group]) {
      const rows = snapshot.tables[table];
      if (!rows) continue;
      const known = new Set(
        this.selectRows<{ name: string }>(`PRAGMA table_info(${table})`).map((c) => c.name)
      );
      this.sqlDb.run(`DELETE FROM ${table}`);
      for (const row of rows) {
        const columns = Object.keys(row).filter((c) => known.has(c));
        this.sqlDb.run(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          columns.map((c) => row[c])
        );
      }
    }
  }

  private selectRows<T>(sql: string, params: SqlValue[] = []): T[] {
    const stmt = this.sqlDb.prepare(sql);
    try {
      stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      return rows;
    } finally {
      stmt.free();
    }
  }

  private markWritten(sql: string): void {
    const group = groupWrittenBy(sql);
    if (!group) return;
    this.dirty.add(group);
    this.scheduleSave();
    if (group === 'user' && !this.askedToPersist) {
      // Ask the browser not to evict our data now that there is something to lose.
      this.askedToPersist = true;
      navigator.storage?.persist?.().catch(() => {});
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(this.saveNow, SAVE_DELAY_MS);
  }

  private saveWhenHidden = (): void => {
    if (document.visibilityState === 'hidden') this.saveNow();
  };

  private saveNow = (): void => {
    this.save().catch((e) => console.warn('[WebDB] save failed, will retry on next change:', e));
  };

  private async save(): Promise<void> {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    // Never store a half-finished transaction; it reschedules a save when it ends.
    if (!this.restored || this.inTransaction || this.dirty.size === 0) return;

    const groups = [...this.dirty];
    this.dirty.clear();
    try {
      const snapshots = groups.map((group) => ({
        key: `${this.dbName}:${group}`,
        value: this.takeSnapshot(group),
      }));
      await idbWrite((store) => {
        for (const { key, value } of snapshots) store.put(value, key);
      });
    } catch (err) {
      groups.forEach((g) => this.dirty.add(g));
      throw err;
    }
  }

  private takeSnapshot(group: RowGroup): RowSnapshot {
    const tables: Record<string, Row[]> = {};
    for (const table of ROW_GROUPS[group]) {
      tables[table] = this.selectRows<Row>(`SELECT * FROM ${table}`);
    }
    return { version: 1, savedAt: new Date().toISOString(), tables };
  }
}

// ── Factory ────────────────────────────────────────────────────────

let sqlPromise: ReturnType<typeof initSqlJs> | null = null;

function getSqlJs() {
  if (!sqlPromise) {
    // Bundled with the app, so it always matches the installed sql.js version
    const wasm = Asset.fromModule(require('sql.js/dist/sql-wasm.wasm'));
    sqlPromise = initSqlJs({ locateFile: () => wasm.uri });
  }
  return sqlPromise;
}

export async function openWebDatabase(dbName: string): Promise<WebSQLiteDatabase> {
  const SQL = await getSqlJs();
  const existingData = await idbGet<Uint8Array>(dbName);
  return new WebSQLiteDatabase(new SQL.Database(existingData), dbName);
}

export async function deleteWebDatabase(dbName: string): Promise<void> {
  await idbWrite((store) => {
    store.delete(dbName);
    for (const group of GROUP_NAMES) store.delete(`${dbName}:${group}`);
  });
}
