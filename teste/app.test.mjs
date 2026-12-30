import test from 'node:test'; import assert from 'node:assert/strict';
import { abrir, servidor, dados, estado, banco } from './servidor.mjs';
import { normalizar, SAES } from '../public/comum.js';
const b = await abrir(); test.after(() => { servidor.close(); servidor.closeAllConnections(); });
const { mensagem } = await import('../api/enviar.js');
const pessoa = { lat: -23.71, lon: -46.7 };
const por = (l) => Object.fromEntries(l.map((u) => [u.id, u]));
test('lê os status e ignora UBS', () => {
  const u = por(normalizar(dados));
  assert.equal(Object.keys(u).length, 17);
  assert.equal(u['santo-amaro'].status, 'nao'); assert.equal(u['cidade-dutra'].status, 'sim'); assert.equal(u.penha.status, 'sim');
  assert.equal(u.lapa.status, 'sem_info'); assert.equal(u['mboi-mirim'].deHoje, false); assert.equal(u['cidade-dutra'].deHoje, true);
});
test('cada SAE casa só com a própria unidade', () => {
  for (const s of SAES) { const l = normalizar([{ unidade: s.nome.toUpperCase(), vacinas: '{"1":{"vacina":"MPOX","disponibilidade":1}}' }]).filter((x) => x.status === 'sim'); assert.deepEqual(l.map((x) => x.id), [s.id]); }
});
test('mensagens: pula dado velho, falha e vazio', () => {
  const l = normalizar(dados);
  assert.match(mensagem(l, pessoa).titulo, /Cidade Dutra/); assert.match(mensagem(l, pessoa).corpo, /Fila pequena.*Mais 1/);
  assert.match(mensagem(null, pessoa).titulo, /Não consegui/);
  const nada = l.map((x) => ({ ...x, status: 'nao' })); assert.equal(mensagem(nada, pessoa), null); assert.ok(mensagem(nada, { ...pessoa, sempre: true }));
  assert.ok(!/mpox|macac/i.test(JSON.stringify(mensagem(l, pessoa))));
});
test('doses: sucesso e falha', async () => {
  assert.equal((await fetch(b + '/api/doses')).status, 200);
  estado.filometro = 'fora'; const r = await fetch(b + '/api/doses'); estado.filometro = 'ok'; assert.equal(r.status, 502);
});
const ok = { inscricao: { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }, dias: [1], horas: [7], ...pessoa };
const post = (o) => fetch(b + '/api/avisos', { method: 'POST', body: JSON.stringify(o) });
test('avisos: salva, apaga e recusa endereço estranho', async () => {
  const r = await post(ok); assert.equal(r.status, 200); const { id } = await r.json(); assert.equal(banco.linhas.get(id).p_lat, -23.71);
  for (const e of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://fcm.googleapis.com.mau.com/x', 'https://a@169.254.169.254/x'])
    assert.equal((await post({ ...ok, inscricao: { ...ok.inscricao, endpoint: e } })).status, 400);
  assert.equal((await post({ ...ok, horas: [3] })).status, 400); assert.equal((await post({ ...ok, dias: [] })).status, 400);
  assert.equal((await fetch(b + '/api/avisos', { method: 'DELETE', body: JSON.stringify({ id }) })).status, 200); assert.equal(banco.linhas.size, 0);
});
test('enviar exige o segredo', async () => {
  assert.equal((await fetch(b + '/api/enviar', { method: 'POST' })).status, 401);
  assert.equal((await fetch(b + '/api/enviar', { method: 'POST', headers: { 'x-segredo': 'certo' } })).status, 200);
});
