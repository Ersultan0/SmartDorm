import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const pgMode = Boolean(process.env.DATABASE_URL);
const file = process.env.SQLITE_PATH || 'data/smartdorm-v3.sqlite';
let pool, sqlite;
export const dbType = pgMode ? 'PostgreSQL' : 'SQLite';
if (pgMode) {
  const { Pool } = (await import('pg')).default;
  pool = new Pool({connectionString: process.env.DATABASE_URL});
} else {
  if (file !== ':memory:') mkdirSync(dirname(file), {recursive:true});
  sqlite = new DatabaseSync(file);
  sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;');
}
const prepare=(sql)=>{let i=0;return sql.replace(/\?/g,()=>'$'+(++i))};
function adapter(client) {
  return {
    async rows(sql,...params) {
      if(pgMode) return (await client.query(prepare(sql),params)).rows;
      return sqlite.prepare(sql).all(...params);
    },
    async one(sql,...params) {return (await this.rows(sql,...params))[0] || null},
    async run(sql,...params) {
      if(pgMode) return (await client.query(prepare(sql),params)).rowCount;
      return Number(sqlite.prepare(sql).run(...params).changes);
    }
  };
}
export const db=adapter(pool);
let queue=Promise.resolve();
export function transaction(fn) {
  const task=queue.then(async()=>{
    const client=pgMode?await pool.connect():null;
    try {
      if(pgMode){await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(99370431)')}
      else sqlite.exec('BEGIN IMMEDIATE');
      const result=await fn(adapter(client));
      if(pgMode)await client.query('COMMIT');else sqlite.exec('COMMIT');
      return result;
    }catch(e){
      try{if(pgMode)await client.query('ROLLBACK');else sqlite.exec('ROLLBACK')}catch{}
      throw e;
    }finally{client?.release()}
  });
  queue=task.catch(()=>{});
  return task;
}
const schema=`
CREATE TABLE IF NOT EXISTS sd3_users (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('student','admin')), university TEXT NOT NULL DEFAULT '',
 course INTEGER NOT NULL DEFAULT 1, phone TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
 is_demo INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sd3_sessions (token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES sd3_users(id) ON DELETE CASCADE,expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sd3_dorms (id TEXT PRIMARY KEY,name TEXT NOT NULL, university TEXT NOT NULL,address TEXT NOT NULL,monthly_fee INTEGER NOT NULL CHECK(monthly_fee>=0),is_demo INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sd3_rooms (id TEXT PRIMARY KEY,dorm_id TEXT NOT NULL REFERENCES sd3_dorms(id),number TEXT NOT NULL,floor INTEGER NOT NULL,capacity INTEGER NOT NULL CHECK(capacity BETWEEN 1 AND 12),UNIQUE(dorm_id,number));
CREATE TABLE IF NOT EXISTS sd3_applications (
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES sd3_users(id),dorm_id TEXT NOT NULL REFERENCES sd3_dorms(id),
 room_id TEXT REFERENCES sd3_rooms(id),status TEXT NOT NULL CHECK(status IN ('pending','approved','checked_in','checked_out','rejected','cancelled')),
 planned_start TEXT NOT NULL,planned_end TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '',decision_note TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,updated_at TEXT NOT NULL,decided_at TEXT,check_in TEXT,check_out TEXT,is_demo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS sd3_apps_room ON sd3_applications(room_id,status);
CREATE INDEX IF NOT EXISTS sd3_apps_user ON sd3_applications(user_id,status);
CREATE UNIQUE INDEX IF NOT EXISTS sd3_one_active ON sd3_applications(user_id) WHERE status IN ('pending','approved','checked_in');
CREATE TABLE IF NOT EXISTS sd3_tickets (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES sd3_users(id),title TEXT NOT NULL,description TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN ('open','in_progress','closed')),reply TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sd3_payments (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES sd3_users(id),application_id TEXT NOT NULL REFERENCES sd3_applications(id),amount INTEGER NOT NULL CHECK(amount>0),period TEXT NOT NULL,method TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(application_id,period));
CREATE TABLE IF NOT EXISTS sd3_catalog (dorm_id TEXT PRIMARY KEY REFERENCES sd3_dorms(id), metadata TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sd3_dorm_accounts (dorm_id TEXT PRIMARY KEY REFERENCES sd3_dorms(id), user_id TEXT NOT NULL UNIQUE REFERENCES sd3_users(id), enabled INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sd3_iin_demo (user_id TEXT PRIMARY KEY REFERENCES sd3_users(id), demo_code TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS sd3_audit (id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,created_at TEXT NOT NULL);
`;
export async function initDB(){
  if(pgMode)await pool.query(schema);else sqlite.exec(schema);
}
export async function closeDB(){if(pgMode)await pool.end();else sqlite.close()}
