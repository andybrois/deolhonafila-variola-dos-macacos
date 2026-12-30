import { buscarDoses } from './_doses.js';
export default async function (req, res) {
  try {
    const unidades = await buscarDoses();
    res.setHeader('Cache-Control', 'public, s-maxage=180');
    res.status(200).json({ consultado: new Date().toISOString(), unidades });
  } catch (e) {
    console.error('filometro:', e?.cause?.code || e?.message);
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ erro: 'filometro_indisponivel' });
  }
}
