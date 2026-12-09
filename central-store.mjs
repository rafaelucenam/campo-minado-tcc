// Uma única instrução reserva ordem e configuração: partidas simultâneas não leem uma contagem antiga.
const RESERVE = `INSERT OR IGNORE INTO sessions
 (code,token_hash,profile_json,experience,first_grid,configuration,created_at)
 WITH orders(grid) AS (VALUES ('quadrada'),('hexagonal')),
 chosen AS (SELECT grid FROM orders ORDER BY
   (SELECT COUNT(*) FROM sessions WHERE experience=? AND first_grid=grid AND deleted_at IS NULL), RANDOM() LIMIT 1),
 configs(id) AS (VALUES ('C01'),('C02'),('C03'),('C04')),
 config AS (SELECT id FROM configs ORDER BY
   (SELECT COUNT(*) FROM sessions WHERE first_grid=(SELECT grid FROM chosen) AND configuration=id AND deleted_at IS NULL), RANDOM() LIMIT 1)
 SELECT ?,?,?,?,(SELECT grid FROM chosen),(SELECT id FROM config),?`;

export class CentralStore {
  constructor(db) { this.db = db; }
  async reserve(code, hash, profile, at) {
    await this.db.prepare(RESERVE).bind(profile.played, code, hash, JSON.stringify(profile), profile.played, at).run();
    return this.get(code);
  }
  get(code) { return this.db.prepare('SELECT * FROM sessions WHERE code=?').bind(code).first(); }
  async save(session, hash) {
    await this.db.prepare('UPDATE sessions SET document=?,revision=? WHERE code=? AND token_hash=? AND revision<? AND deleted_at IS NULL')
      .bind(JSON.stringify(session),session.revision,session.code,hash,session.revision).run();
  }
  async list() {
    const result = await this.db.prepare('SELECT document FROM sessions WHERE document IS NOT NULL AND deleted_at IS NULL ORDER BY created_at DESC').all();
    return result.results.map(row => JSON.parse(row.document));
  }
  async trash() {
    const result=await this.db.prepare("SELECT code,document,deleted_at FROM sessions WHERE deleted_at IS NOT NULL AND profile_json!='{}' ORDER BY deleted_at DESC").all();
    return result.results.map(row=>({code:row.code,session:row.document?JSON.parse(row.document):null,removedAt:row.deleted_at}));
  }
  async purged() {
    const result=await this.db.prepare("SELECT code FROM sessions WHERE deleted_at IS NOT NULL AND profile_json='{}'").all();
    return result.results.map(row=>row.code);
  }
  async purge(codes) {
    for(let start=0;start<codes.length;start+=50) {
      await this.db.batch(codes.slice(start,start+50).map(code=>this.db.prepare(`UPDATE sessions SET
        profile_json='{}',experience='',first_grid='',configuration='',created_at='',document=NULL,revision=0
        WHERE code=? AND deleted_at IS NOT NULL`).bind(code)));
    }
  }
  async remove(codes,restore=false) {
    for(let start=0;start<codes.length;start+=50) {
      await this.db.batch(codes.slice(start,start+50).map(code=>this.db.prepare("UPDATE sessions SET deleted_at=? WHERE code=? AND profile_json!='{}'")
        .bind(restore?null:new Date().toISOString(),code)));
    }
  }
  async limited(key, maximum, windowMs) {
    const now = Date.now();
    const [, result] = await this.db.batch([
      this.db.prepare(`INSERT INTO request_limits(key,started,count) VALUES(?,?,1)
        ON CONFLICT(key) DO UPDATE SET count=CASE WHEN started<? THEN 1 ELSE count+1 END,
        started=CASE WHEN started<? THEN excluded.started ELSE started END`).bind(key,now,now-windowMs,now-windowMs),
      this.db.prepare('SELECT count FROM request_limits WHERE key=?').bind(key),
    ]);
    return result.results[0].count > maximum;
  }
  async login(hash, expires) {
    await this.db.batch([
      this.db.prepare('DELETE FROM dev_logins WHERE expires<?').bind(Date.now()),
      this.db.prepare('INSERT INTO dev_logins VALUES(?,?)').bind(hash,expires),
    ]);
  }
  async authenticated(hash) {
    return Boolean(await this.db.prepare('SELECT token_hash FROM dev_logins WHERE token_hash=? AND expires>?').bind(hash,Date.now()).first());
  }
  async logout(hash) { await this.db.prepare('DELETE FROM dev_logins WHERE token_hash=?').bind(hash).run(); }
}
