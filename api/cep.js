const UA = { 'user-agent': 'tem-dose/1.0' };
const pega = async (u) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const iguais = (a, b) => { let i = 0; while (i < 8 && a[i] === b[i]) i++; return i; };

export default async function (req, res) {
  const cep = String(req.query.cep || '').replace(/\D/g, '');
  res.setHeader('Cache-Control', 'no-store');
  if (cep.length !== 8) return res.status(400).json({ erro: 'cep_invalido' });
  try {
    const e = await pega(`https://viacep.com.br/ws/${cep}/json/`);
    if (e.erro) return res.status(404).json({ erro: 'cep_nao_encontrado' });
    if (e.uf !== 'SP') return res.status(422).json({ erro: 'fora_de_sp' });
    const base = 'https://nominatim.openstreetmap.org/search?format=json&countrycodes=br&addressdetails=1&limit=10';
    let achado = null;
    if (e.logradouro) {
      const l = await pega(`${base}&street=${encodeURIComponent(e.logradouro)}&city=${encodeURIComponent(e.localidade)}&state=SP`);
      // Ruas homônimas: fica a de CEP mais parecido.
      achado = l.map((x) => ({ x, n: iguais(cep, String(x.address?.postcode || '').replace(/\D/g, '')) }))
        .filter((o) => o.n >= 3).sort((a, b) => b.n - a.n)[0]?.x;
    }
    if (!achado) {
      if (e.logradouro) await new Promise((r) => setTimeout(r, 1100));
      const l = await pega(`${base}&q=${encodeURIComponent([e.bairro, e.localidade, 'SP'].filter(Boolean).join(', '))}`);
      achado = l[0];
    }
    if (!achado) return res.status(404).json({ erro: 'cep_nao_encontrado' });
    res.setHeader('Cache-Control', 'public, s-maxage=2592000');
    // Arredonda para cerca de 1 km: basta para ordenar e não expõe a casa.
    res.status(200).json({ bairro: e.bairro || e.localidade, lat: +(+achado.lat).toFixed(2), lon: +(+achado.lon).toFixed(2) });
  } catch (err) {
    console.error('cep:', err?.message);
    res.status(502).json({ erro: 'cep_indisponivel' });
  }
}
