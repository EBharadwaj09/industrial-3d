// Warehouse Stock 3D: Node.js + SQLite backend.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// An error that should be shown to the user.
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };

function createApp(dbFile = path.join(__dirname, 'data.db')) {
  const db = new DatabaseSync(dbFile);
  db.exec('CREATE TABLE IF NOT EXISTS bins (id INTEGER PRIMARY KEY, qty INTEGER NOT NULL CHECK (qty BETWEEN 0 AND 8))');
  for (let i = 1; i <= 12; i++) db.prepare('INSERT OR IGNORE INTO bins VALUES (?, ?)').run(i, (i * 3) % 7);
  const state = () => db.prepare('SELECT id, qty FROM bins ORDER BY id').all();
  function action({ type, bin, qty }) {
    const n = Number(qty);
    const row = db.prepare('SELECT qty FROM bins WHERE id = ?').get(Number(bin));
    if (!row || !Number.isInteger(n) || n < 1 || !['in', 'out'].includes(type)) fail(400, 'Check bin and quantity');
    const next = row.qty + (type === 'in' ? n : -n);
    if (next < 0 || next > 8) fail(409, 'A bin holds 0 to 8 cartons');
    db.prepare('UPDATE bins SET qty = ? WHERE id = ?').run(next, Number(bin));
  }
  const send = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
      }
      if (req.method === 'GET' && pathname === '/api/state') return send(res, 200, state());
      if (req.method === 'POST' && pathname === '/api/action') {
        let text = '';
        for await (const chunk of req) {
          text += chunk;
          if (text.length > 5000) fail(413, 'Request too large');
        }
        action(JSON.parse(text) ?? {});
        return send(res, 200, state());
      }
      send(res, 404, { error: 'Not found' });
    } catch (err) {
      send(res, err.status ?? 400, { error: err.status ? err.message : 'Bad request' });
    }
  }).on('close', () => db.close());
}

if (require.main === module) {
  const port = process.env.PORT || 3101;
  createApp().listen(port, process.env.PORT ? '0.0.0.0' : '127.0.0.1', () => console.log('Running on port ' + port));
}
module.exports = createApp;
