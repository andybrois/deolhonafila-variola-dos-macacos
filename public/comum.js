// Compartilhado entre o site e as funções do servidor.
export const SAES = [
  { id: 'santo-amaro', chave: /SANTO AMARO|DENI[ZS]E DORNELAS/, nome: 'SAE Santo Amaro', end: 'R. Padre José de Anchieta, 640', tel: '1152838330', lat: -23.6469, lon: -46.7071 },
  { id: 'mboi-mirim', chave: /BOI MIRIM/, nome: "SAE M'Boi Mirim", end: 'R. Deocleciano de Oliveira Filho, 641', tel: '1151087320', lat: -23.668, lon: -46.7555 },
  { id: 'cidade-dutra', chave: /DUTRA/, nome: 'SAE Cidade Dutra', end: 'R. Cristina de Vasconcelos Ceccato, 109', tel: '1152377515', lat: -23.7106, lon: -46.7049 },
  { id: 'mitsutani', chave: /MITSUTANI/, nome: 'SAE Jardim Mitsutani', end: 'R. Vittório Emanuele Rossi, 97', tel: '1158415376', lat: -23.6327, lon: -46.7756 },
  { id: 'jabaquara', chave: /JABAQUARA|\bCECI\b/, nome: 'SAE Jabaquara', end: 'R. dos Comerciários, 236', tel: '1152378845', lat: -23.6476, lon: -46.6387 },
  { id: 'ipiranga', chave: /IPIRANGA|JOSE FRANCISCO DE ARAUJO/, nome: 'SAE Ipiranga', end: 'R. Gonçalves Ledo, 606', tel: '1152378861', lat: -23.5967, lon: -46.5985 },
  { id: 'vila-prudente', chave: /VILA PRUDENTE|SHIRLEI/, nome: 'SAE Vila Prudente', end: 'Pça. Centenário de Vila Prudente, 108', tel: '1152378480', lat: -23.5819, lon: -46.583 },
  { id: 'penha', chave: /PENHA/, nome: 'SAE Penha', end: 'Pça. Nossa Senhora da Penha, 55 (vacina no Hospital Dia Penha)', tel: '1152378881', lat: -23.5264, lon: -46.5497 },
  { id: 'betinho', chave: /BETINHO|HERBERT/, nome: 'SAE Herbert de Souza (Betinho)', end: 'Av. Arquiteto Vilanova Artigas, 515', tel: '1152375992', lat: -23.5857, lon: -46.4927 },
  { id: 'sao-mateus', chave: /SAO MATEUS/, nome: 'SAE São Mateus', end: 'Av. Mateo Bei, 838', tel: '1152378915', lat: -23.5909, lon: -46.4896 },
  { id: 'cidade-lider', chave: /LIDER/, nome: 'SAE Cidade Líder II', end: 'R. Médio Iguaçu, 86', tel: '1152378892', lat: -23.554, lon: -46.4713 },
  { id: 'fidelis-ribeiro', chave: /FIDELIS/, nome: 'SAE Fidélis Ribeiro', end: 'R. Peixoto, 100', tel: '1152378932', lat: -23.5115, lon: -46.5053 },
  { id: 'butanta', chave: /BUTANTA/, nome: 'SAE Butantã', end: 'R. Dr. Bernardo Guertzenstein, 45', tel: '1152390228', lat: -23.5721, lon: -46.7626 },
  { id: 'lapa', chave: /LAPA|PAULO CESAR BONFIM/, nome: 'SAE Lapa', end: 'R. Tomé de Souza, 30', tel: '1138328618', lat: -23.5254, lon: -46.7069 },
  { id: 'campos-eliseos', chave: /CAMPOS ELI/, nome: 'SAE Campos Elíseos', end: 'Al. Cleveland, 374', tel: '1152377551', lat: -23.5319, lon: -46.642 },
  { id: 'nossa-senhora-do-o', chave: /SENHORA DO O\b/, nome: 'SAE Nossa Senhora do Ó', end: 'Av. Itaberaba, 1.377', tel: '1152376016', lat: -23.49, lon: -46.6945 },
  { id: 'santana', chave: /SANTANA|LOTT?ENBERG|LUTEMBERG/, nome: 'SAE Santana', end: 'R. Dr. Luís Lustosa da Silva, 339', tel: '1152377566', lat: -23.4869, lon: -46.6285 },
];

export const limpar = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

export function km(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const porDistancia = (lista, casa) =>
  lista.map((x) => ({ ...x, km: km(casa, x) })).sort((a, b) => a.km - b.km);

export const hojeSP = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

function dataDe(texto) {
  const t = String(texto ?? '');
  let m = t.match(/(\d{4})-(\d\d)-(\d\d)/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/(\d\d)\/(\d\d)\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

// Devolve as 17 unidades. status: 'sim' | 'nao' | 'sem_oferta' | 'sem_info'
export function normalizar(dados, agora = new Date()) {
  if (!Array.isArray(dados) || !dados.length) throw new Error('resposta sem unidades');
  const saes = dados.filter((x) => /\bSAE\b|\bIST\b|AIDS|HOSPITAL DIA/.test(limpar(x.unidade)));
  return SAES.map(({ chave, ...u }) => {
    const achados = saes.filter((x) => chave.test(limpar(x.unidade)));
    let melhor = { status: 'sem_info', fila: null, atualizado: null, deHoje: null };
    const peso = { sim: 3, nao: 2, sem_oferta: 1, sem_info: 0 };
    for (const x of achados) {
      let v = [];
      try { v = Object.values(JSON.parse(x.vacinas || '{}') || {}); } catch { /* sem lista */ }
      const m = v.filter((a) => /MPOX|VARIOLA|MACACO|SIMIA/.test(limpar(a?.vacina)));
      const p1 = m.filter((a) => /\b1\s*[AªOº]?\s*DOSE|PRIMEIRA|\bD1\b/.test(limpar(a.vacina)));
      const doses = p1.length ? p1 : m.filter((a) => !/\b2\s*[AªOº]?\s*DOSE|SEGUNDA|\bD2\b/.test(limpar(a.vacina)));
      const st = !doses.length ? 'sem_info'
        : doses.some((a) => String(a.disponibilidade) === '1') ? 'sim'
        : doses.some((a) => String(a.disponibilidade) === '0') ? 'nao' : 'sem_oferta';
      if (peso[st] >= peso[melhor.status]) {
        const dia = dataDe(x.last_info);
        melhor = { status: st, fila: x.indice_fila || null, atualizado: x.last_info || null, deHoje: dia ? dia === hojeSP(agora) : null };
      }
    }
    return { ...u, ...melhor };
  });
}
