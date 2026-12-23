/*
 * Nexo — tiers e ranked.
 * Tiers de LT5 (mais baixo) a HT1 (mais alto), como nas tier lists de PvP.
 * O bot tem 5 níveis (HT5 a HT1). No ranked, os 5 primeiros jogos de cada modo são de colocação (MD5):
 * começa contra o HT3 e cada vitória sobe um nível, cada derrota desce. No fim dos 5 jogos o tier sai
 * do desempenho nesses jogos (rating de desempenho, como no xadrez). Depois, cada jogo mexe nos pontos
 * (Elo, K = 32) contra o nível do bot mais perto dos teus pontos.
 * O mesmo código corre no servidor (que manda nos resultados públicos) e no launcher (ranked local).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NexoTiers = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TIERS = ['LT5', 'HT5', 'LT4', 'HT4', 'LT3', 'HT3', 'LT2', 'HT2', 'LT1', 'HT1'];
  // Pontos para a classificação Geral (soma dos tiers de todos os modos).
  const TIER_POINTS = { LT5: 1, HT5: 2, LT4: 3, HT4: 4, LT3: 6, HT3: 10, LT2: 20, HT2: 30, LT1: 45, HT1: 60 };
  const BASE = 900; // centro do LT5
  const STEP = 100; // distância entre tiers
  const BOT_LEVELS = ['HT5', 'HT4', 'HT3', 'HT2', 'HT1'];
  const BOT_RATING = { HT5: 1000, HT4: 1200, HT3: 1400, HT2: 1600, HT1: 1800 };
  const LEVEL_INFO = {
    HT5: 'Principiante: reage devagar, falha a mira e quase não usa os itens.',
    HT4: 'Básico: já faz críticos e w-tap de vez em quando, cura-se tarde.',
    HT3: 'Médio: combos curtos, escudo e machado, cura-se a tempo.',
    HT2: 'Forte: reação rápida, críticos frequentes, troca de itens sem hesitar.',
    HT1: 'Topo: mira quase perfeita, críticos e w-tap sempre que dá, poucas falhas.'
  };
  const PLACEMENT_GAMES = 5;
  const START_LEVEL = 'HT3';
  const K_FACTOR = 32;
  const MIN_RATING = 700;
  const MAX_RATING = 2400;
  const HISTORY = 20;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isTier = t => TIERS.includes(t);
  const isLevel = l => BOT_LEVELS.includes(l);
  const isScore = s => s === 0 || s === 0.5 || s === 1;
  const OUTCOME_SCORE = { win: 1, loss: 0, draw: 0.5 };

  function tierOf(rating) {
    if (rating === null || rating === undefined || !Number.isFinite(rating)) return null;
    return TIERS[clamp(Math.floor((rating - (BASE - STEP / 2)) / STEP), 0, TIERS.length - 1)];
  }
  const tierRank = t => TIERS.indexOf(t);
  const tierCenter = t => BASE + STEP * tierRank(t);

  function expected(r, opp) { return 1 / (1 + Math.pow(10, (opp - r) / 400)); }

  // Rating de desempenho: o R que faz a soma das vitórias esperadas igual à pontuação real.
  function performance(games) {
    const list = (games || []).filter(g => isLevel(g.level) && isScore(g.s));
    if (!list.length) return null;
    const opp = list.map(g => BOT_RATING[g.level]);
    const score = list.reduce((n, g) => n + g.s, 0);
    let r;
    if (score <= 0) r = Math.min(...opp) - 400;
    else if (score >= list.length) r = Math.max(...opp) + 400;
    else {
      let lo = 0, hi = 3000;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        const sum = opp.reduce((n, o) => n + expected(mid, o), 0);
        if (sum < score) lo = mid; else hi = mid;
      }
      r = (lo + hi) / 2;
    }
    return Math.round(clamp(r, MIN_RATING, MAX_RATING));
  }

  // Pontos no fim da colocação: o desempenho, mas nunca mais de um tier acima do melhor nível
  // que venceste, nem mais de um tier abaixo do nível mais fraco que te venceu.
  function placementRating(games) {
    const list = (games || []).filter(g => isLevel(g.level) && isScore(g.s));
    const perf = performance(list);
    if (perf === null) return null;
    const won = list.filter(g => g.s === 1).map(g => BOT_RATING[g.level]);
    const lost = list.filter(g => g.s === 0).map(g => BOT_RATING[g.level]);
    const cap = won.length ? Math.max(...won) + STEP : BOT_RATING[BOT_LEVELS[0]] - STEP;
    const floor = lost.length ? Math.min(...lost) - STEP : Math.max(...won);
    return Math.round(clamp(perf, Math.min(floor, cap), cap));
  }

  function emptyState() {
    return { rating: null, tier: null, peak: null, games: 0, wins: 0, losses: 0, draws: 0, placement: [], history: [], updatedAt: 0 };
  }

  function normalizeState(st) {
    const s = st && typeof st === 'object' ? st : {};
    const e = emptyState();
    const num = (v, d) => (Number.isFinite(v) ? v : d);
    const placement = Array.isArray(s.placement) ? s.placement.filter(g => g && isLevel(g.level) && isScore(g.s)).slice(0, PLACEMENT_GAMES) : [];
    const placed = placement.length >= PLACEMENT_GAMES;
    const rating = placed && Number.isFinite(s.rating) ? clamp(Math.round(s.rating), MIN_RATING, MAX_RATING) : null;
    return {
      rating,
      tier: tierOf(rating),
      peak: rating === null ? null : Math.max(rating, num(s.peak, rating)),
      games: Math.max(0, Math.round(num(s.games, e.games))),
      wins: Math.max(0, Math.round(num(s.wins, 0))),
      losses: Math.max(0, Math.round(num(s.losses, 0))),
      draws: Math.max(0, Math.round(num(s.draws, 0))),
      placement,
      history: Array.isArray(s.history) ? s.history.slice(0, HISTORY) : [],
      updatedAt: num(s.updatedAt, 0)
    };
  }

  const placed = st => !!st && Array.isArray(st.placement) && st.placement.length >= PLACEMENT_GAMES && st.rating !== null;

  // Nível do bot para o próximo jogo.
  function nextLevel(st) {
    const s = normalizeState(st);
    if (!placed(s)) {
      if (!s.placement.length) return START_LEVEL;
      const last = s.placement[s.placement.length - 1];
      const i = BOT_LEVELS.indexOf(last.level) + (last.s === 1 ? 1 : last.s === 0 ? -1 : 0);
      return BOT_LEVELS[clamp(i, 0, BOT_LEVELS.length - 1)];
    }
    let best = BOT_LEVELS[0];
    for (const l of BOT_LEVELS) if (Math.abs(BOT_RATING[l] - s.rating) <= Math.abs(BOT_RATING[best] - s.rating)) best = l;
    return best;
  }

  // Aplica um jogo e devolve o estado novo (não mexe no original).
  function applyGame(st, game) {
    const s = normalizeState(st);
    const level = game && game.level;
    const sc = game && (isScore(game.s) ? game.s : OUTCOME_SCORE[game.outcome]);
    if (!isLevel(level) || !isScore(sc)) throw new Error('Jogo inválido.');
    const at = Number.isFinite(game.at) ? game.at : Date.now();
    const before = { rating: s.rating, tier: s.tier };
    s.games += 1;
    if (sc === 1) s.wins += 1; else if (sc === 0) s.losses += 1; else s.draws += 1;
    let delta = null;
    let placedNow = false;
    if (!placed(s)) {
      s.placement = [...s.placement, { level, s: sc }];
      if (s.placement.length >= PLACEMENT_GAMES) {
        s.rating = placementRating(s.placement);
        placedNow = true;
      }
    } else {
      delta = Math.round(K_FACTOR * (sc - expected(s.rating, BOT_RATING[level])));
      s.rating = clamp(s.rating + delta, MIN_RATING, MAX_RATING);
    }
    s.tier = tierOf(s.rating);
    s.peak = s.rating === null ? null : Math.max(s.rating, s.peak || s.rating);
    s.updatedAt = at;
    s.history = [{ at, level, s: sc, delta, rating: s.rating, tier: s.tier }, ...s.history].slice(0, HISTORY);
    return { state: s, delta, placedNow, before, after: { rating: s.rating, tier: s.tier } };
  }

  function describe(st) {
    const s = normalizeState(st);
    return {
      placed: placed(s),
      left: Math.max(0, PLACEMENT_GAMES - s.placement.length),
      tier: s.tier,
      rating: s.rating,
      peakTier: tierOf(s.peak),
      next: nextLevel(s),
      games: s.games, wins: s.wins, losses: s.losses, draws: s.draws,
      placement: s.placement.slice()
    };
  }

  function overallPoints(modes) {
    let points = 0;
    for (const st of Object.values(modes || {})) if (st && isTier(st.tier) && placed(st)) points += TIER_POINTS[st.tier];
    return points;
  }

  // Ordem da tabela: pontos, depois vitórias, depois quem lá chegou primeiro.
  function compareEntries(a, b) {
    return (b.rating - a.rating) || (b.wins - a.wins) || ((a.updatedAt || 0) - (b.updatedAt || 0));
  }

  return {
    TIERS, TIER_POINTS, BOT_LEVELS, BOT_RATING, LEVEL_INFO, PLACEMENT_GAMES, START_LEVEL, K_FACTOR, MIN_RATING, MAX_RATING,
    OUTCOME_SCORE, isTier, isLevel, tierOf, tierRank, tierCenter, expected, performance, placementRating,
    emptyState, normalizeState, placed, nextLevel, applyGame, describe, overallPoints, compareEntries
  };
});
