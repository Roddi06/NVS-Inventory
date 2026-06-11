const express = require('express');
const initSqlJs = require('sql.js');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'ecoclad-change-this-secret-in-production';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../data/inventory.db');

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

let db;

function saveDb() {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function dbRun(sql, params = []) { db.run(sql, params); saveDb(); }

function dbGet(sql, params = []) {
  const stmt = db.prepare(sql); stmt.bind(params);
  if (stmt.step()) { const row = stmt.getAsObject(); stmt.free(); return row; }
  stmt.free(); return null;
}

function dbAll(sql, params = []) {
  const rows = []; const stmt = db.prepare(sql); stmt.bind(params);
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free(); return rows;
}

function dbInsert(sql, params = []) {
  db.run(sql, params);
  const row = dbGet('SELECT last_insert_rowid() as id');
  saveDb(); return row ? row.id : null;
}

async function initDb() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) { const fileBuffer = fs.readFileSync(DB_PATH); db = new SQL.Database(fileBuffer); }
  else { db = new SQL.Database(); }
  db.run(`PRAGMA foreign_keys = ON`);
  db.run(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'staff', active INTEGER NOT NULL DEFAULT 1, created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category TEXT NOT NULL, subcat TEXT NOT NULL DEFAULT '', sku TEXT NOT NULL DEFAULT '', qty REAL NOT NULL DEFAULT 0, min_qty REAL NOT NULL DEFAULT 0, unit TEXT NOT NULL DEFAULT 'each', purchase_price REAL NOT NULL DEFAULT 0, location TEXT NOT NULL DEFAULT 'Warehouse', notes TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, address TEXT DEFAULT '', status TEXT NOT NULL DEFAULT 'active', notes TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS dispatches (id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER NOT NULL, job_id INTEGER NOT NULL, qty REAL NOT NULL, dispatched_date TEXT NOT NULL, returned_date TEXT DEFAULT NULL, dispatched_by INTEGER, notes TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`);
  db.run(`CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id INTEGER, detail TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')))`);
  saveDb();
  const userCount = dbGet('SELECT COUNT(*) as c FROM users');
  if (!userCount || userCount.c === 0) {
    const hash = bcrypt.hashSync('admin123', 10);
    dbInsert(`INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`, ['Admin', 'admin@ecoclad.com.au', hash, 'admin']);
    console.log('✓ Default admin: admin@ecoclad.com.au / admin123');
  }
  const itemCount = dbGet('SELECT COUNT(*) as c FROM items');
  if (!itemCount || itemCount.c === 0) {
    const seed = [
      ['Acrylic Render — White 20kg','material','Render','M-001',80,20,'bags',38.5,'Warehouse',''],
      ['Base Coat Render — Grey 20kg','material','Render','M-002',60,15,'bags',32,'Warehouse',''],
      ['Tyrolean Finish — White 20kg','material','Render','M-003',30,10,'bags',41,'Warehouse',''],
      ['Texture Coat — Sand Finish 15L','material','Render','M-004',24,8,'pails',95,'Warehouse',''],
      ['Gyprock Plaster — 13mm Sheet','material','Plaster','M-005',200,40,'sheets',22,'Warehouse',''],
      ['Cornice Cement 20kg','material','Plaster','M-006',35,10,'bags',18,'Warehouse',''],
      ['Setting Compound 20kg','material','Plaster','M-007',28,8,'bags',24,'Warehouse',''],
      ['Jointing Tape 50m','material','Plaster','M-008',60,15,'rolls',6.5,'Warehouse',''],
      ['Cornice — Cove 75mm 4.8m','material','Moulding','M-009',120,20,'lengths',14,'Warehouse',''],
      ['Cornice — Cove 130mm 4.8m','material','Moulding','M-010',80,15,'lengths',21,'Warehouse',''],
      ['Ornamental Ceiling Rose 600mm','material','Moulding','M-011',12,4,'each',85,'Warehouse',''],
      ['Dado Rail — Primed MDF 4.2m','material','Moulding','M-012',50,10,'lengths',18,'Warehouse',''],
      ['Stop Bead — Galv 3mm 2.4m','material','Beads & Mesh','M-013',90,20,'lengths',4.8,'Warehouse',''],
      ['Corner Bead — Angle 2.4m','material','Beads & Mesh','M-014',110,25,'lengths',3.5,'Warehouse',''],
      ['Fibreglass Render Mesh 50m roll','material','Beads & Mesh','M-015',18,5,'rolls',68,'Warehouse',''],
      ['Bonding Agent 20L','material','Primer & Bonding','M-016',14,4,'pails',72,'Warehouse',''],
      ['Render Primer 15L','material','Primer & Bonding','M-017',10,3,'pails',85,'Warehouse',''],
      ['Plastering Trowel — Stainless 16"','tool','Hand Tools','T-001',12,4,'each',65,'Warehouse',''],
      ['Plastering Hawk 12"','tool','Hand Tools','T-002',10,3,'each',35,'Warehouse',''],
      ['Feather Edge / Darby 1.2m','tool','Hand Tools','T-003',6,2,'each',48,'Warehouse',''],
      ['Corner Trowel — Internal','tool','Hand Tools','T-004',8,2,'each',28,'Warehouse',''],
      ['Corner Trowel — External','tool','Hand Tools','T-005',8,2,'each',28,'Warehouse',''],
      ['Render Float — Sponge','tool','Hand Tools','T-006',14,4,'each',22,'Warehouse',''],
      ['Mixing Drill — Makita 1200W','tool','Power Tools','T-007',4,2,'each',420,'Warehouse',''],
      ['Paddle Mixer Attachment 120mm','tool','Power Tools','T-008',8,3,'each',55,'Warehouse',''],
      ['Tyrolean Gun / Roughcast Sprayer','tool','Power Tools','T-009',2,1,'each',380,'Warehouse',''],
      ['Render Pump — Ritmo M','tool','Plant','T-010',1,1,'unit',18500,'Warehouse',''],
      ['Safety Harness — Full Body','tool','Safety','T-011',8,3,'each',145,'Warehouse',''],
      ['Hard Hat','tool','Safety','T-012',10,4,'each',28,'Warehouse',''],
      ['Toyota HiLux Ute — 1ABC 123','asset','Vehicle','A-001',1,1,'vehicle',52000,'Warehouse',''],
      ['Enclosed Trailer — 10x6','asset','Vehicle','A-002',1,1,'unit',9500,'Warehouse','Material carry'],
      ['Aluminium Scaffold — 3 Bay','asset','Access','A-003',2,1,'sets',4800,'Warehouse',''],
      ['Pump Jack Scaffold System','asset','Access','A-004',1,1,'set',7200,'Warehouse',''],
      ['Mixing Bin — 200L','asset','Equipment','A-005',4,2,'each',320,'Warehouse',''],
      ['Mortar Mixer — Petrol 130L','asset','Equipment','A-006',1,1,'unit',3800,'Warehouse',''],
    ];
    seed.forEach(r => dbInsert(`INSERT INTO items (name,category,subcat,sku,qty,min_qty,unit,purchase_price,location,notes) VALUES (?,?,?,?,?,?,?,?,?,?)`, r));
    dbInsert(`INSERT INTO jobs (name,address,status) VALUES (?,?,?)`, ['J-2401 — Balcatta Commercial Fitout','Balcatta WA 6021','active']);
    dbInsert(`INSERT INTO jobs (name,address,status) VALUES (?,?,?)`, ['J-2402 — Fremantle Heritage Render','Fremantle WA 6160','active']);
    dbInsert(`INSERT INTO jobs (name,address,status) VALUES (?,?,?)`, ['J-2403 — Joondalup New Build','Joondalup WA 6027','active']);
    console.log('✓ Sample inventory seeded');
  }
}

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, '../public')));

function requireAuth(req, res, next) {
  const token = req.cookies.token || (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Session expired — please log in again' }); }
}
function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}
function auditLog(userId, action, entity, entityId, detail = '') {
  try { dbInsert(`INSERT INTO audit_log (user_id,action,entity,entity_id,detail) VALUES (?,?,?,?,?)`, [userId, action, entity, entityId, detail]); } catch(e) {}
}

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  const user = dbGet('SELECT * FROM users WHERE email = ? AND active = 1', [email.toLowerCase().trim()]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) return res.status(401).json({ error: 'Invalid email or password' });
  const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { httpOnly: true, maxAge: 7*24*60*60*1000, sameSite: 'lax' });
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
});
app.post('/api/auth/logout', (req, res) => { res.clearCookie('token'); res.json({ ok: true }); });
app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: req.user }));
app.put('/api/auth/change-password', requireAuth, (req, res) => {
  const { current_password, new_password } = req.body;
  const user = dbGet('SELECT * FROM users WHERE id = ?', [req.user.id]);
  if (!bcrypt.compareSync(current_password, user.password_hash)) return res.status(400).json({ error: 'Current password is incorrect' });
  dbRun('UPDATE users SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(new_password, 10), req.user.id]);
  res.json({ ok: true });
});

app.get('/api/items', requireAuth, (req, res) => {
  const items = dbAll('SELECT * FROM items WHERE active = 1 ORDER BY category, subcat, name');
  const dispMap = {};
  dbAll('SELECT item_id, SUM(qty) as dqty FROM dispatches WHERE returned_date IS NULL GROUP BY item_id').forEach(d => { dispMap[d.item_id] = d.dqty; });
  items.forEach(i => { i.dispatched_qty = dispMap[i.id] || 0; i.available_qty = i.qty - i.dispatched_qty; });
  res.json(items);
});
app.post('/api/items', requireAuth, (req, res) => {
  const { name, category, subcat, sku, qty, min_qty, unit, purchase_price, location, notes } = req.body;
  if (!name || !category) return res.status(400).json({ error: 'Name and category required' });
  const id = dbInsert(`INSERT INTO items (name,category,subcat,sku,qty,min_qty,unit,purchase_price,location,notes) VALUES (?,?,?,?,?,?,?,?,?,?)`, [name, category, subcat||'', sku||'', qty||0, min_qty||0, unit||'each', purchase_price||0, location||'Warehouse', notes||'']);
  auditLog(req.user.id, 'CREATE', 'item', id, name); res.json({ id });
});
app.put('/api/items/:id', requireAuth, (req, res) => {
  const { name, category, subcat, sku, qty, min_qty, unit, purchase_price, location, notes } = req.body;
  dbRun(`UPDATE items SET name=?,category=?,subcat=?,sku=?,qty=?,min_qty=?,unit=?,purchase_price=?,location=?,notes=?,updated_at=datetime('now') WHERE id=?`, [name, category, subcat||'', sku||'', qty||0, min_qty||0, unit||'each', purchase_price||0, location||'Warehouse', notes||'', req.params.id]);
  auditLog(req.user.id, 'UPDATE', 'item', req.params.id, name); res.json({ ok: true });
});
app.delete('/api/items/:id', requireAuth, requireAdmin, (req, res) => {
  dbRun('UPDATE items SET active=0 WHERE id=?', [req.params.id]);
  auditLog(req.user.id, 'DELETE', 'item', req.params.id, ''); res.json({ ok: true });
});

app.get('/api/jobs', requireAuth, (req, res) => {
  res.json(dbAll("SELECT * FROM jobs ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, created_at DESC"));
});
app.post('/api/jobs', requireAuth, (req, res) => {
  const { name, address, status, notes } = req.body;
  if (!name) return res.status(400).json({ error: 'Job name required' });
  const id = dbInsert('INSERT INTO jobs (name,address,status,notes) VALUES (?,?,?,?)', [name, address||'', status||'active', notes||'']);
  auditLog(req.user.id, 'CREATE', 'job', id, name); res.json({ id });
});
app.put('/api/jobs/:id', requireAuth, (req, res) => {
  const { name, address, status, notes } = req.body;
  dbRun(`UPDATE jobs SET name=?,address=?,status=?,notes=?,updated_at=datetime('now') WHERE id=?`, [name, address||'', status||'active', notes||'', req.params.id]);
  auditLog(req.user.id, 'UPDATE', 'job', req.params.id, name); res.json({ ok: true });
});

app.get('/api/dispatches', requireAuth, (req, res) => {
  res.json(dbAll(`SELECT d.*, i.name as item_name, i.category, i.subcat, i.unit, i.purchase_price, j.name as job_name, j.address as job_address, u.name as dispatched_by_name FROM dispatches d JOIN items i ON d.item_id=i.id JOIN jobs j ON d.job_id=j.id LEFT JOIN users u ON d.dispatched_by=u.id ORDER BY d.dispatched_date DESC, d.id DESC`));
});
app.post('/api/dispatches', requireAuth, (req, res) => {
  const { item_id, job_id, qty, dispatched_date, notes } = req.body;
  if (!item_id || !job_id || !qty) return res.status(400).json({ error: 'Item, job and quantity required' });
  const item = dbGet('SELECT * FROM items WHERE id = ?', [item_id]);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  const disp = dbGet('SELECT COALESCE(SUM(qty),0) as total FROM dispatches WHERE item_id = ? AND returned_date IS NULL', [item_id]);
  const available = item.qty - (disp ? disp.total : 0);
  if (qty > available) return res.status(400).json({ error: `Only ${available} ${item.unit} available` });
  const id = dbInsert('INSERT INTO dispatches (item_id,job_id,qty,dispatched_date,dispatched_by,notes) VALUES (?,?,?,?,?,?)', [item_id, job_id, qty, dispatched_date||new Date().toISOString().slice(0,10), req.user.id, notes||'']);
  auditLog(req.user.id, 'DISPATCH', 'dispatch', id, `${qty}x ${item.name}`); res.json({ id });
});
app.put('/api/dispatches/:id/return', requireAuth, (req, res) => {
  dbRun('UPDATE dispatches SET returned_date = ? WHERE id = ? AND returned_date IS NULL', [new Date().toISOString().slice(0,10), req.params.id]);
  auditLog(req.user.id, 'RETURN', 'dispatch', req.params.id, ''); res.json({ ok: true });
});

app.get('/api/users', requireAuth, requireAdmin, (req, res) => {
  res.json(dbAll('SELECT id,name,email,role,active,created_at FROM users ORDER BY name'));
});
app.post('/api/users', requireAuth, requireAdmin, (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required' });
  if (dbGet('SELECT id FROM users WHERE email = ?', [email.toLowerCase().trim()])) return res.status(400).json({ error: 'Email already registered' });
  const id = dbInsert('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', [name, email.toLowerCase().trim(), bcrypt.hashSync(password, 10), role||'staff']);
  auditLog(req.user.id, 'CREATE', 'user', id, email); res.json({ id });
});
app.put('/api/users/:id', requireAuth, requireAdmin, (req, res) => {
  const { name, role, active, password } = req.body;
  if (password) dbRun('UPDATE users SET name=?,role=?,active=?,password_hash=? WHERE id=?', [name, role, active?1:0, bcrypt.hashSync(password,10), req.params.id]);
  else dbRun('UPDATE users SET name=?,role=?,active=? WHERE id=?', [name, role, active?1:0, req.params.id]);
  res.json({ ok: true });
});

app.get('/api/reports/summary', requireAuth, (req, res) => {
  const totalItems = (dbGet('SELECT COUNT(*) as c FROM items WHERE active=1')||{}).c||0;
  const totalValue = (dbGet('SELECT COALESCE(SUM(qty*purchase_price),0) as v FROM items WHERE active=1')||{}).v||0;
  const onJobValue = (dbGet('SELECT COALESCE(SUM(d.qty*i.purchase_price),0) as v FROM dispatches d JOIN items i ON d.item_id=i.id WHERE d.returned_date IS NULL')||{}).v||0;
  const lowStock = (dbGet(`SELECT COUNT(*) as c FROM items i WHERE active=1 AND (i.qty-COALESCE((SELECT SUM(qty) FROM dispatches d WHERE d.item_id=i.id AND d.returned_date IS NULL),0))<=i.min_qty`)||{}).c||0;
  const activeDispatches = (dbGet('SELECT COUNT(*) as c FROM dispatches WHERE returned_date IS NULL')||{}).c||0;
  res.json({ totalItems, totalValue, onJobValue, warehouseValue: totalValue-onJobValue, lowStock, activeDispatches });
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, '../public/index.html')));

initDb().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EcoClad WA Inventory running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Failed to init database:', err);
  process.exit(1);
});