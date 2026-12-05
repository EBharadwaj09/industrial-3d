const test = require('node:test');
const assert = require('node:assert');
const createApp = require('../server');

test('Warehouse Stock 3D saves valid actions and rejects invalid ones', async (t) => {
  const server = createApp(':memory:').listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;
  const act = async (body) => {
    const res = await fetch(base + '/api/action', { method: 'POST', body: JSON.stringify(body) });
    return { status: res.status, data: await res.json() };
  };
  assert.equal((await fetch(base)).status, 200);
  assert.equal((await fetch(base + '/api/state')).status, 200);
  assert.equal((await act({ type: 'in', bin: 1, qty: 9 })).status, 409);
  const ok = await act({ type: 'in', bin: 1, qty: 2 });
  assert.equal(ok.data[0].qty, 5);
  assert.equal((await act({ type: 'out', bin: 99, qty: 1 })).status, 400);
});
