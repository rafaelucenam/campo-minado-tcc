// Uma única instrução reserva ordem e configuração: partidas simultâneas não leem uma contagem antiga.
const RESERVE = `INSERT OR IGNORE INTO sessions
 (code,token_hash,profile_json,experience,first_grid,configuration,created_at)
 WITH orders(grid) AS (VALUES ('quadrada'),('hexagonal')),
 chosen AS (SELECT grid FROM orders ORDER BY
   (SELECT COUNT(*) FROM sessions WHERE experience=? AND first_grid=grid), RANDOM() LIMIT 1),
 configs(id) AS (VALUES ('C01'),('C02'),('C03'),('C04')),
 config AS (SELECT id FROM configs ORDER BY
   (SELECT COUNT(*) FROM sessions WHERE first_grid=(SELECT grid FROM chosen) AND configuration=id), RANDOM() LIMIT 1)
 SELECT ?,?,?,?,(SELECT grid FROM chosen),(SELECT id FROM config),?`;

export class CentralStore {
  constructor(db) { this.db = db; }
  async reserve(code, hash, profile, at) {
    await this.db.prepare(RESERVE).bind(profile.played, code, hash, JSON.stringify(profile), profile.played, at).run();
    return this.get(code);
  }
  get(code) { return this.db.prepare('SELECT * FROM sessions WHERE code=?').bind(code).first(); }
  async save(session, hash) {
    await this.db.prepare('UPDATE sessions SET document=?,revision=? WHERE code=? AND token_hash=? AND revision<?')
      .bind(JSON.stringify(session),session.revision,session.code,hash,session.revision).run();
  }
  async list() {
    const result = await this.db.prepare('SELECT document FROM sessions WHERE document IS NOT NULL ORDER BY created_at DESC').all();
    return result.results.map(row => JSON.parse(row.document));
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
