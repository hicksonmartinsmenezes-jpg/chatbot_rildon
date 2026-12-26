/**
 * x2-lancamentos-vps.js — envia a captura semanal de Lançamentos do Lente Rildon à VPS, para a
 * tela de Lançamentos do catalogo.exe (par de catalogo-rildon: POST /api/catalogo/sync/lancamentos).
 *
 * O X2 (Compras > Catálogo de Produtos, "primeira entrada" por período de recebimento) é a fonte
 * da verdade do que é lançamento; o catálogo na VPS não consegue deduzir isso sozinho. Cada
 * captura vira { de, ate, codigos } (datas yyyy-mm-dd). Reenviar o mesmo período só substitui a lista.
 *
 * Best-effort (mesmo critério de x2-catalogo-vps.js): sem CATALOGO_VPS_URL / CATALOGO_VPS_TOKEN no
 * .env, ou com falha de rede, só registra no log e devolve um status — nunca lança, para a captura
 * (já salva em disco) não ser desfeita.
 *
 * Uso manual: `npm run lancamentos-enviar-vps` reenvia TODAS as capturas salvas em disco.
 */
const fs = require('fs');
const path = require('path');

function dataBrParaIso(texto) {
  const m = String(texto || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

// snapshot salvo pelo x2-lancamentos-scraper -> corpo aceito pela VPS (ou null se sem período).
function capturaParaCorpo(snapshot) {
  const periodo = (snapshot && snapshot.periodoRecebimento) || {};
  const de = dataBrParaIso(periodo.de);
  const ate = dataBrParaIso(periodo.ate);
  if (!de || !ate) return null;
  const codigos = [...new Set((snapshot.produtos || []).map((p) => String(p.codigo || '').trim()).filter(Boolean))];
  return { de, ate, codigos };
}

async function enviarLancamentosParaVps(snapshot, {
  base = process.env.CATALOGO_VPS_URL,
  token = process.env.CATALOGO_VPS_TOKEN,
  fetchFn = fetch,
  log = console.log,
} = {}) {
  const url = String(base || '').replace(/\/+$/, '');
  if (!url || !token) {
    log('(CATALOGO_VPS_URL/CATALOGO_VPS_TOKEN não configurados no .env — lançamentos NÃO enviados ao catálogo da VPS.)');
    return 'vps_nao_configurada';
  }
  const corpo = capturaParaCorpo(snapshot);
  if (!corpo) {
    log('(captura de lançamentos sem período de recebimento válido — não enviada à VPS.)');
    return 'sem_periodo';
  }
  try {
    const resp = await fetchFn(`${url}/api/catalogo/sync/lancamentos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Interno-Token': token },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(60000),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      log(`(VPS recusou a captura de lançamentos ${corpo.de} a ${corpo.ate}: HTTP ${resp.status} — ${json.error || 'sem detalhe'}.)`);
      return 'vps_recusou';
    }
    log(`Lançamentos de ${corpo.de} a ${corpo.ate} enviados ao catálogo da VPS (${corpo.codigos.length} código(s)).`);
    return 'vps_ok';
  } catch (e) {
    log(`(não consegui enviar os lançamentos à VPS: ${e.message})`);
    return 'vps_falha';
  }
}

// Reenvia todas as capturas já salvas (uma por período de recebimento).
async function enviarTodasAsCapturas(opcoes = {}) {
  const { LANCAMENTOS_DIR } = require('./x2-lancamentos-scraper');
  let nomes = [];
  try { nomes = fs.readdirSync(LANCAMENTOS_DIR).filter((f) => f.startsWith('captura-') && f.endsWith('.json')).sort(); } catch { /* sem capturas */ }
  const resultados = [];
  for (const nome of nomes) {
    let snapshot;
    try { snapshot = JSON.parse(fs.readFileSync(path.join(LANCAMENTOS_DIR, nome), 'utf8')); } catch { continue; }
    resultados.push(await enviarLancamentosParaVps(snapshot, opcoes));
  }
  return resultados;
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  enviarTodasAsCapturas().then((r) => { process.exitCode = r.length && r.every((s) => s === 'vps_ok') ? 0 : 1; });
}

module.exports = { enviarLancamentosParaVps, enviarTodasAsCapturas, capturaParaCorpo, dataBrParaIso };
