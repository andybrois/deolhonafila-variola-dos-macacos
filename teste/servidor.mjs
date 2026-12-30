// Servidor local que imita o Vercel, com filômetro e banco de mentira.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const R = path.join(import.meta.dirname, '..');
const tipos = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png' };
export const banco = { linhas: new Map(), segredo: 'certo' };
export const estado = { filometro: 'ok' };
const v = (d, n) => JSON.stringify({ 1: { vacina: n || 'VARÍOLA DOS MACACOS (1ª DOSE)', disponibilidade: d, ordem: 1 }, 2: { vacina: 'VARÍOLA DOS MACACOS (2ª DOSE)', disponibilidade: 1, ordem: 2 } });
const hoje = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) + ' 07:02';
export const dados = [
  { unidade: 'UBS SANTO AMARO', vacinas: v(1), indice_fila: 'SEM FILA', last_info: hoje },
  { unidade: 'SAE IST/AIDS SANTO AMARO', vacinas: v(0), indice_fila: 'FILA GRANDE', last_info: hoje },
  { unidade: "SAE IST/AIDS M'BOI MIRIM", vacinas: v(1), indice_fila: 'SEM FILA', last_info: '01/01/2020 08:00' },
  { unidade: 'SAE IST/AIDS CIDADE DUTRA', vacinas: v(1), indice_fila: 'FILA PEQUENA', last_info: hoje },
  { unidade: 'HOSPITAL DIA PENHA', vacinas: v(1, 'MPOX'), indice_fila: 'SEM FILA', last_info: hoje },
  { unidade: 'SAE LAPA', vacinas: null, indice_fila: 'AGUARDANDO', last_info: null }];
export const servidor = http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x'); let corpo = ''; for await (const c of q) corpo += c;
  const json = (c, o) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  if (u.pathname === '/mock/dados') return estado.filometro === 'ok' ? json(200, dados) : q.socket.destroy();
  if (u.pathname.startsWith('/rest/v1/rpc/')) {
    const a = JSON.parse(corpo), f = u.pathname.split('/').pop();
    if (f === 'td_salvar') { const id = '00000000-0000-4000-8000-00000000000' + banco.linhas.size; banco.linhas.set(id, a); return json(200, id); }
    if (f === 'td_apagar') { banco.linhas.delete(a.p_id); s.writeHead(204); return s.end(); }
    return a.p_segredo === banco.segredo ? json(200, []) : json(401, {});
  }
  if (u.pathname.startsWith('/api/')) {
    const f = path.join(R, 'api', path.basename(u.pathname) + '.js'); if (!fs.existsSync(f)) return json(404, {});
    const req = { method: q.method, headers: q.headers, query: Object.fromEntries(u.searchParams), body: corpo ? JSON.parse(corpo) : undefined };
    const res = { setHeader: (k, x) => s.setHeader(k, x), status(c) { s.statusCode = c; return this; }, json(o) { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(o)); }, end: () => s.end() };
    return (await import(f)).default(req, res);
  }
  const f = path.join(R, 'public', path.normalize(u.pathname === '/' ? 'index.html' : u.pathname));
  if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': tipos[f.split('.').pop()] || 'application/octet-stream' }); s.end(fs.readFileSync(f));
});
export async function abrir(porta = 0) {
  await new Promise((r) => servidor.listen(porta, r)); const b = 'http://localhost:' + servidor.address().port;
  Object.assign(process.env, { FILOMETRO_URL: b + '/mock/dados', SUPABASE_URL: b, SUPABASE_KEY: 'x', SITE_URL: 'https://exemplo.com' });
  const { default: w } = await import('web-push'); const k = w.generateVAPIDKeys(); process.env.VAPID_PUBLICA = k.publicKey; process.env.VAPID_PRIVADA = k.privateKey;
  return b;
}
if (process.argv[1] === import.meta.filename) console.log(await abrir(3000));
