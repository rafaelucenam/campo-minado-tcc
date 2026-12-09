import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export async function localDatabase(directory) {
  await mkdir(directory,{recursive:true});
  const sqlite=new DatabaseSync(fileURLToPath(new URL('sessions.sqlite',directory)));
  sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  if(!sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sessions'").get()) {
    sqlite.exec(await readFile(new URL('./drizzle/0000_coleta.sql',import.meta.url),'utf8'));
  }
  if(!sqlite.prepare('PRAGMA table_info(sessions)').all().some(column=>column.name==='deleted_at')) {
    sqlite.exec(await readFile(new URL('./drizzle/0001_lixeira.sql',import.meta.url),'utf8'));
  }
  const wrap = (sql,args=[])=>({
    sql,args,
    bind(...values){return wrap(sql,values);},
    async first(){return sqlite.prepare(sql).get(...args)??null;},
    async all(){return {results:sqlite.prepare(sql).all(...args)};},
    async run(){return {meta:sqlite.prepare(sql).run(...args)};},
  });
  return {
    prepare:sql=>wrap(sql),
    async batch(statements){
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results=statements.map(({sql,args})=>({results:sqlite.prepare(sql).all(...args)}));
        sqlite.exec('COMMIT');return results;
      }catch(error){sqlite.exec('ROLLBACK');throw error;}
    },
    close(){sqlite.close();},
  };
}
