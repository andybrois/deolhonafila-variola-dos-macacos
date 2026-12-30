import { SAES, normalizar, porDistancia } from '/comum.js';
const $ = (id) => document.getElementById(id);
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const le = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const grava = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } };
let casa = null;

const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
const api = async (u, o) => {
  const r = await fetch(u, o); const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erro || 'falha'), { codigo: j.erro });
  return j;
};

async function doses() {
  try { return (await api('/api/doses')).unidades; }
  catch (e) {
    // Segunda chance: direto do aparelho da pessoa, que está no Brasil.
    try { return normalizar(await (await fetch('https://deolhonafila-api.smsprefeiturasp.com.br/api/dados', { signal: AbortSignal.timeout(12000) })).json()); }
    catch { throw e; }
  }
}
const ERROS = {
  cep_invalido: 'O CEP precisa ter 8 números.', cep_nao_encontrado: 'Não achei esse CEP. Confira os números.',
  fora_de_sp: 'Por enquanto, só funciona para CEPs do estado de São Paulo.', cep_indisponivel: 'A busca de CEP não respondeu. Tente de novo em instantes.',
  dados_invalidos: 'Este navegador não é compatível com os avisos. Tente pelo Chrome.', avisos_indisponiveis: 'Não consegui salvar agora. Tente de novo em instantes.',
};
const STATUS = { sim: ['Tem 1ª dose', 'sim'], nao: ['Sem dose', 'nao'], sem_oferta: ['Não oferece', 'outro'], sem_info: ['Sem informação', 'outro'] };
const minus = (s) => s ? s[0] + s.slice(1).toLowerCase() : '';

function mostrar(unidades, bairro) {
  $('res').hidden = false; $('rt').textContent = 'Perto de ' + bairro;
  const topo = $('topo');
  if (!unidades) {
    topo.className = 'topo sem';
    topo.replaceChildren(el('b', { textContent: 'O filômetro não respondeu' }), 'Não dá para saber agora onde há dose. Ligue para a unidade mais próxima ou tente de novo mais tarde.');
  }
  const l = porDistancia(unidades || SEM, casa);
  if (unidades) {
    const p = l.find((u) => u.status === 'sim' && u.deHoje !== false);
    topo.className = 'topo' + (p ? '' : ' sem');
    topo.replaceChildren(el('b', { textContent: p ? p.nome : l.every((u) => u.status === 'sem_info') ? 'Sem informação sobre a vacina' : 'Nenhuma dose confirmada hoje' }),
      p ? `É a unidade com 1ª dose mais perto, a cerca de ${Math.max(1, Math.round(p.km))} km.` : 'Ligue um aviso abaixo para saber quando aparecer.');
  }
  $('lista').className = 'curta'; $('mais').hidden = false;
  $('lista').replaceChildren(...l.map((u) => {
    const [t, c] = STATUS[u.status];
    const mapa = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${u.nome}, ${u.end}, São Paulo`);
    return el('li', { className: 'u' }, el('span', { className: 'km', textContent: Math.max(1, Math.round(u.km)) + ' km' }),
      el('div', {}, el('strong', { textContent: u.nome }), el('small', { textContent: u.end }),
        ...(u.atualizado ? [el('small', { textContent: 'Atualizado: ' + u.atualizado + (u.deHoje === false ? ' (não é de hoje)' : '') })] : []),
        el('a', { href: 'tel:+55' + u.tel, textContent: 'Ligar' }), el('a', { href: mapa, target: '_blank', rel: 'noopener', textContent: 'Abrir no mapa' })),
      el('div', { className: 'st' }, el('span', { className: c, textContent: unidades ? t : '' }), ...(u.fila ? [el('small', { textContent: minus(u.fila) })] : [])));
  }));
}
const SEM = SAES.map((u) => ({ ...u, status: 'sem_info' }));

$('cep').addEventListener('input', (e) => { const n = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = n.length > 5 ? n.slice(0, 5) + '-' + n.slice(5) : n; });
async function buscar(rolar) {
  const cep = $('cep').value.replace(/\D/g, ''); $('erro').textContent = '';
  if (cep.length !== 8) { $('erro').textContent = ERROS.cep_invalido; return false; }
  $('ir').disabled = true; $('ir').textContent = 'Buscando…';
  try {
    const [c, d] = await Promise.allSettled([api('/api/cep?cep=' + cep), doses()]);
    if (c.status === 'rejected') throw c.reason;
    casa = c.value; grava('cep', cep);
    mostrar(d.status === 'fulfilled' ? d.value : null, casa.bairro);
    if (rolar) $('res').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    return true;
  } catch (e) { $('erro').textContent = ERROS[e.codigo] || 'Sem conexão. Tente de novo.'; return false; }
  finally { $('ir').disabled = false; $('ir').textContent = 'Buscar'; }
}
$('mais').addEventListener('click', () => { $('lista').className = ''; $('mais').hidden = true; });
$('f').addEventListener('submit', (e) => { e.preventDefault(); buscar(true); });

const pref = le('aviso') || { dias: [1, 2, 3, 4, 5], horas: [7, 9], sempre: false };
const chips = (alvo, itens, sel) => $(alvo).replaceChildren(...itens.map(([v, t]) => el('label', {}, el('input', { type: 'checkbox', value: v, checked: sel.includes(v), id: alvo + v }), el('span', { textContent: t }))));
chips('dias', [1, 2, 3, 4, 5, 6, 0].map((d) => [d, DIAS[d]]), pref.dias);
chips('horas', Array.from({ length: 12 }, (_, i) => [i + 7, i + 7 + 'h']), pref.horas);
$('sempre').checked = pref.sempre;
const marcados = (id) => [...$(id).querySelectorAll('input:checked')].map((i) => +i.value);
const pintar = () => {
  const a = le('aviso'); const on = !!a?.id;
  $('ligado').hidden = $('desligar').hidden = !on; $('ligar').textContent = on ? 'Salvar mudanças' : 'Ligar avisos';
  if (on) $('resumo').textContent = `Dias: ${a.dias.map((d) => DIAS[d]).join(', ')}. Horários: ${a.horas.map((h) => h + 'h').join(', ')}.`;
};
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = matchMedia('(display-mode:standalone)').matches || navigator.standalone;
if (iphone && !instalado) { $('ios').hidden = false; $('ligar').disabled = true; }
pintar();

const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));
$('a').addEventListener('submit', async (e) => {
  e.preventDefault(); const erro = (t) => { $('ea').textContent = t; }; erro('');
  const dias = marcados('dias'), horas = marcados('horas'), sempre = $('sempre').checked;
  if (!dias.length || !horas.length) return erro('Escolha pelo menos um dia e um horário.');
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return erro('Este navegador não recebe avisos. Se abriu pelo WhatsApp ou Instagram, abra no Chrome.');
  $('ligar').disabled = true;
  try {
    // A permissão vem primeiro: alguns navegadores exigem que siga o toque.
    if (await Notification.requestPermission() !== 'granted') return erro('Os avisos estão bloqueados. Libere as notificações deste site nas configurações do navegador.');
    if (!casa && !(await buscar(false))) { erro('Coloque seu CEP lá em cima primeiro.'); $('cep').focus(); return; }
    const { chave } = await api('/api/avisos');
    if (!chave) return erro(ERROS.avisos_indisponiveis);
    await navigator.serviceWorker.register('/sw.js');
    const reg = await navigator.serviceWorker.ready;
    const ins = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
    const { id } = await api('/api/avisos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ inscricao: ins.toJSON(), dias, horas, sempre, lat: casa.lat, lon: casa.lon }) });
    grava('aviso', { id, dias, horas, sempre }); pintar();
    $('ligado').scrollIntoView({ block: 'center' });
  } catch (x) { erro(ERROS[x.codigo] || 'Não consegui ligar os avisos neste navegador.'); }
  finally { $('ligar').disabled = false; }
});
$('desligar').addEventListener('click', async () => {
  $('ea').textContent = '';
  try {
    await api('/api/avisos', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: le('aviso')?.id }) });
    const reg = await navigator.serviceWorker?.getRegistration(); await (await reg?.pushManager.getSubscription())?.unsubscribe();
    grava('aviso', null); pintar(); $('ea').textContent = 'Avisos desligados e dados apagados.';
  } catch { $('ea').textContent = 'Não consegui desligar agora. Tente de novo.'; }
});
$('comp').addEventListener('click', async () => {
  const d = { title: 'Tem dose?', text: 'Veja qual SAE tem a 1ª dose da vacina da mpox perto de você:', url: location.origin };
  try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.text + ' ' + d.url); $('comp').textContent = 'Link copiado'; } } catch { /* cancelou */ }
});
const salvo = le('cep');
if (salvo) { $('cep').value = salvo.slice(0, 5) + '-' + salvo.slice(5); buscar(false); }
