import { rpc } from './_banco.js';
const HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
const lista = (v, min, max) => Array.isArray(v) && v.length > 0 && v.length <= 24 && v.every((n) => Number.isInteger(n) && n >= min && n <= max);
const UUID = /^[0-9a-f-]{36}$/;

export default async function (req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ chave: process.env.VAPID_PUBLICA || null });
    const b = req.body || {};
    if (req.method === 'DELETE') {
      if (!UUID.test(b.id || '')) return res.status(400).json({ erro: 'dados_invalidos' });
      await rpc('td_apagar', { p_id: b.id });
      return res.status(200).json({ ok: true });
    }
    if (req.method !== 'POST') return res.status(405).end();
    let host = '';
    try { const u = new URL(b.inscricao?.endpoint); if (u.protocol === 'https:' && !u.port) host = u.hostname; } catch { /* inválido */ }
    const k = b.inscricao?.keys || {};
    if (!HOST.test(host) || b.inscricao.endpoint.length > 1000 || !/^[\w-]{80,100}=*$/.test(k.p256dh || '') || !/^[\w-]{20,30}=*$/.test(k.auth || '') ||
      !lista(b.dias, 0, 6) || !lista(b.horas, 7, 18) ||
      !(b.lat > -26 && b.lat < -19) || !(b.lon > -54 && b.lon < -44)) return res.status(400).json({ erro: 'dados_invalidos' });
    const id = await rpc('td_salvar', {
      p_endpoint: b.inscricao.endpoint, p_p256dh: k.p256dh, p_auth: k.auth,
      p_dias: [...new Set(b.dias)], p_horas: [...new Set(b.horas)],
      p_lat: +b.lat.toFixed(2), p_lon: +b.lon.toFixed(2), p_sempre: b.sempre === true,
    });
    res.status(200).json({ id });
  } catch (e) {
    console.error('avisos:', e?.message);
    res.status(502).json({ erro: 'avisos_indisponiveis' });
  }
}
