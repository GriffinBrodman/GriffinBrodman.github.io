// Browser stand-in for node:sqlite's DatabaseSync, backed by sql.js (MIT, vendored in demo/vendor).
// Only the slice of the API that server/store.js uses: exec, prepare().run/get/all.
/* global initSqlJs */
const SQL = await initSqlJs({ locateFile: f => new URL(`./vendor/${f}`, import.meta.url).href });

let initial = null;
/** Bytes to open the next DatabaseSync with (a saved demo world), or null for a fresh one. */
export function setInitialBytes(bytes) { initial = bytes; }

const norm = a => a.map(v => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : typeof v === 'bigint' ? Number(v) : v));

export class DatabaseSync {
  constructor() { this.db = initial ? new SQL.Database(initial) : new SQL.Database(); initial = null; }
  exec(sql) { this.db.exec(sql); }
  prepare(sql) {
    const db = this.db;
    const withStmt = (params, fn) => {
      const st = db.prepare(sql);
      try { if (params.length) st.bind(norm(params)); return fn(st); } finally { st.free(); }
    };
    return {
      run: (...p) => withStmt(p, st => {
        st.step();
        const changes = db.getRowsModified();
        const lastInsertRowid = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
        return { changes, lastInsertRowid };
      }),
      get: (...p) => withStmt(p, st => (st.step() ? st.getAsObject() : undefined)),
      all: (...p) => withStmt(p, st => { const out = []; while (st.step()) out.push(st.getAsObject()); return out; }),
    };
  }
  export() { return this.db.export(); }
}
