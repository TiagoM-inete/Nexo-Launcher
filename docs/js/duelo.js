/*
 * Nexo — as regras do duelo do site (sem desenho): física e combate do Minecraft 1.9+ vistos de lado, a 20 ticks
 * por segundo, e um bot com os mesmos valores por nível que o NexoBot (js/data.js). Também corre em Node, nos testes.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.NexoDuelo = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HALF = 9.4;          // meia largura da arena, em blocos
  const REACH = 3;
  const COOLDOWN = 12.5;     // ticks da barra de ataque da espada
  const ARMOR = 0.4;         // o que passa a armadura de diamante
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const fighter = (x, dir) => ({
    x, y: 0, vx: 0, vy: 0, ground: true, dir, hp: 20, cd: 99, inv: 0, sprint: false, lock: false,
    swing: 99, hurt: 99, walk: 0, lastJump: -99, kbAt: -99, combo: 0,
    st: { hits: 0, crits: 0, sprintHits: 0, full: 0, fullMiss: 0, early: 0, clicks: 0, best: 0, combos: [], kb: 0, jr: 0, dealt: 0, taken: 0, reach: [], first: false }
  });

  function create(rng) {
    return { t: 0, a: fighter(-4.5, 1), b: fighter(4.5, -1), over: null, events: [], rng: rng || Math.random };
  }

  const charge = f => clamp((f.cd + 0.5) / COOLDOWN, 0, 1);
  const edge = (p, q) => Math.max(0, Math.abs(p.x - q.x) - 0.3);

  function move(g, f, o, inp) {
    f.dir = o.x >= f.x ? 1 : -1;
    const fwd = inp.move === f.dir;
    if (!fwd) { f.sprint = false; f.lock = false; } else if (!f.lock) f.sprint = true;
    if (inp.jump && f.ground) {
      f.vy = 0.42;
      f.ground = false;
      f.lastJump = g.t;
      if (f.sprint) f.vx += f.dir * 0.16;
      if (g.t - f.kbAt <= 1) { f.vx *= 0.55; f.st.jr++; f.kbAt = -99; } // jump reset logo a seguir ao golpe
    }
    const acc = f.ground ? (f.sprint ? 0.1275 : 0.098) : (f.sprint ? 0.026 : 0.02);
    f.vx += inp.move * acc;
    f.x += f.vx;
    f.y += f.vy;
    f.walk += Math.abs(f.vx);
    f.vx *= f.ground ? 0.546 : 0.91;
    f.vy = (f.vy - 0.08) * 0.98;
    if (f.y <= 0) { f.y = 0; f.vy = 0; f.ground = true; } else f.ground = false;
    if (Math.abs(f.x) > HALF) { f.x = Math.sign(f.x) * HALF; f.vx = 0; }
  }

  function endCombo(f) { if (f.combo >= 3) f.st.combos.push(f.combo); f.combo = 0; }

  function attack(g, f, o, who) {
    const c = charge(f), full = c > 0.9, d = edge(f, o);
    const st = f.st;
    f.swing = 0;
    f.cd = 0;
    st.clicks++;
    if (full) st.full++; else st.early++;
    if (d > REACH || Math.abs(f.y - o.y) > 1.9 || o.inv > 0) {
      if (full) st.fullMiss++;
      g.events.push({ type: 'miss', who, x: f.x + f.dir * 1.6, y: f.y + 1.1, blocked: d <= REACH });
      return false;
    }
    const sprint = f.sprint && full;
    const crit = full && !f.ground && f.vy < 0 && !f.sprint;
    const dmg = 7 * (0.2 + c * c * 0.8) * (crit ? 1.5 : 1) * ARMOR;
    o.hp = Math.max(0, o.hp - dmg);
    o.inv = 10;
    o.hurt = 0;
    st.hits++;
    st.dealt += dmg;
    o.st.taken += dmg;
    st.reach.push(d);
    if (crit) st.crits++;
    if (sprint) st.sprintHits++;
    if (!g.first) { g.first = who; st.first = true; }
    endCombo(o);
    f.combo++;
    st.best = Math.max(st.best, f.combo);
    // knockback: 0,4 e mais 0,5 com sprint; um salto no instante do golpe corta-o
    const jr = g.t - o.lastJump <= 1;
    const grounded = o.ground || jr;
    if (grounded) o.st.kb++;
    let kb = 0.4 + (sprint ? 0.5 : 0);
    if (jr) { kb *= 0.55; o.st.jr++; }
    o.vx = o.vx / 2 + f.dir * kb;
    if (o.ground) { o.vy = 0.36; o.ground = false; o.kbAt = g.t; }
    if (sprint) { f.vx *= 0.6; f.sprint = false; f.lock = true; }
    g.events.push({ type: 'hit', who, crit, sprint, dmg, x: o.x, y: o.y + 1.2, combo: f.combo });
    return true;
  }

  const age = f => { f.cd++; f.swing++; f.hurt++; if (f.inv > 0) f.inv--; };

  function step(g, ia, ib) {
    if (g.over) return;
    g.t++;
    age(g.a);
    age(g.b);
    move(g, g.a, g.b, ia);
    move(g, g.b, g.a, ib);
    // os corpos não se atravessam: empurram-se quando estão encostados
    const gap = g.b.x - g.a.x, near = 0.75 - Math.abs(gap);
    if (near > 0 && Math.abs(g.a.y - g.b.y) < 1.7) {
      const s = gap >= 0 ? 1 : -1, side = g.side || s;
      const push = (side === s ? near : 0.75 + Math.abs(gap)) / 2;
      g.a.x = clamp(g.a.x - side * push, -HALF, HALF);
      g.b.x = clamp(g.b.x + side * push, -HALF, HALF);
    } else g.side = gap >= 0 ? 1 : -1;
    // quem ataca primeiro no mesmo tick é à sorte, como a ordem dos pacotes
    const order = g.rng() < 0.5 ? ['a', 'b'] : ['b', 'a'];
    for (const w of order) {
      const me = g[w], ot = w === 'a' ? g.b : g.a, inp = w === 'a' ? ia : ib;
      if (inp.attack && me.hp > 0) {
        const hit = attack(g, me, ot, w);
        const mind = w === 'a' ? g.mindA : g.mindB, omind = w === 'a' ? g.mindB : g.mindA;
        if (mind) mind.onSwing(g, hit);
        if (hit && omind) omind.onHurt(g, ot);
      }
      if (ot.hp <= 0) { g.over = w; endCombo(g.a); endCombo(g.b); g.events.push({ type: 'over', who: w }); return; }
    }
  }

  /** O bot: vê o adversário com o atraso da reação do nível e decide como o NexoBot, em ponto pequeno. */
  class Mind {
    constructor(level, me, rng, ease) {
      this.L = level;
      this.ease = ease || 0; // ticks a mais antes de bater (os primeiros níveis, no site)
      this.me = me;
      this.rng = rng || Math.random;
      this.seen = [];
      this.delay = Math.max(1, Math.round(level.reaction / 50));
      this.keep = 2.4;
      this.nextThink = 0;
      this.release = 0;
      this.jumpIn = -1;
      this.plan = 'hit';
      this.minC = level.minCharge;
    }

    pickPlan() {
      this.plan = this.rng() < this.L.crit ? 'crit' : 'hit';
      this.clean = this.rng() < this.L.critSkill;
      this.minC = clamp(this.L.minCharge + (this.rng() - 0.5) * 2 * this.L.clickSd, 0.3, 1);
      this.err = (this.rng() + this.rng() - 1) * this.L.aimNoise * 0.12; // erro a medir a distância
    }

    onSwing(g, hit) {
      if (hit && this.rng() < this.L.wtap) this.release = Math.max(1, Math.round((this.L.wtapMs[0] + this.rng() * (this.L.wtapMs[1] - this.L.wtapMs[0])) / 50));
      this.chasing = hit && this.rng() < this.L.chase;
      this.pickPlan();
    }

    onHurt(g, me) {
      if (this.rng() < this.L.jumpReset) this.jumpIn = Math.round((this.L.jrDelay[0] + this.rng() * (this.L.jrDelay[1] - this.L.jrDelay[0])) / 50);
      if (this.rng() < this.L.panic) this.minC = 0.4;
    }

    act(g) {
      const me = g[this.me], foe = this.me === 'a' ? g.b : g.a, L = this.L, rng = this.rng;
      this.seen.push({ x: foe.x, y: foe.y, vx: foe.vx, inv: foe.inv, c: charge(foe) });
      if (this.seen.length > this.delay + 1) this.seen.shift();
      const p = this.seen[0];
      if (this.err === undefined) this.pickPlan();
      if (g.t >= this.nextThink) {
        this.nextThink = g.t + L.think / 50;
        this.wrong = rng() < L.misread;
        this.keep = this.wrong ? 1.2 + rng() * 2.6 : foe.hp <= 6 ? 2.2 : 3.4;
        this.away = rng() < L.strafe;
      }
      const dir = foe.x >= me.x ? 1 : -1;
      const lead = Math.min(this.delay, 4) * p.vx * L.aimGain;
      const dist = Math.max(0, Math.abs(p.x + lead - me.x) - 0.3) + this.err;
      const c = charge(me), ready = c >= this.minC;
      const danger = !this.wrong && p.c > 0.75 && p.inv <= this.delay; // ele também está pronto a bater
      const out = { move: 0, jump: false, attack: false };

      if (this.jumpIn === 0 && me.ground) out.jump = true;
      if (this.jumpIn >= 0) this.jumpIn--;

      const open = p.inv - this.delay <= 1; // já não está invencível
      if (this.release > 0) { this.release--; out.move = 0; }
      else if (this.chasing) out.move = dist > 2.2 ? dir : 0;
      else if (ready && (open || dist > 3.4)) out.move = dist > 2.75 ? dir : dist < 1.6 && this.away ? -dir : this.plan === 'hit' && me.lock ? 0 : dir;
      else out.move = dist < this.keep + (danger ? 0.5 : 0) ? (this.away ? -dir : 0) : dist > this.keep + 1.2 ? dir : 0;
      if (c > 0.85) this.chasing = false;

      // o salto para o crítico deixa-o exposto: os níveis altos só saltam quando tu não estás pronto
      const bold = !danger || rng() < 0.05 + L.misread * 0.3;
      if (this.plan === 'crit' && c >= this.minC - 0.45 && me.ground && dist < 3.1 && bold && !out.jump) out.jump = true;
      if (!me.ground && this.plan === 'crit') out.move = 0;

      const falling = !me.ground && me.vy < -0.05;
      const skip = this.plan === 'crit' && !me.ground && this.clean && !falling;
      const can = ready && !skip && open && dist <= REACH - 0.03;
      this.wait = can ? (this.wait || 0) + 1 : 0;
      if (can && this.wait >= Math.max(1, this.delay - 1) + this.ease) {
        this.wait = 0;
        if (rng() >= L.miss) out.attack = true;
      }
      return out;
    }
  }

  // ---------- relatório: as mesmas categorias, pesos e letras do launcher, no kit Sword ----------
  const n1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
  const n2 = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
  const pct = (a, b) => (b > 0 ? Math.round((100 * a) / b) : 0);
  const gradeOf = s => (s >= 85 ? 'A' : s >= 70 ? 'B' : s >= 55 ? 'C' : s >= 40 ? 'D' : 'E');
  const avg = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

  function report(g, me) {
    const f = g[me], o = me === 'a' ? g.b : g.a, s = f.st, q = o.st, out = [], good = [];
    const add = (cat, sev, title, detail, fix) => out.push({ cat, sev, level: ['', 'baixa', 'média', 'alta'][sev], title, detail, fix });
    if (s.hits + q.hits >= 6 && q.hits > s.hits * 1.4) add('dano', q.hits > s.hits * 2 ? 3 : 2, 'Perdeste as trocas', `Ele acertou-te ${q.hits} vezes e tu acertaste-lhe ${s.hits}.`, 'Espera no limite do alcance (3 blocos), bate quando ele entra e sai logo a seguir.');
    else if (s.hits + q.hits >= 6 && s.hits >= q.hits * 1.3) good.push(`Ganhaste as trocas: ${s.hits} golpes contra ${q.hits}.`);
    if (s.kb >= 4) {
      const r = s.jr / s.kb;
      if (r < 0.2) add('dano', r < 0.1 ? 2 : 1, 'Quase sem jump reset', `Só saltaste no momento do golpe em ${s.jr} dos ${s.kb} golpes que levaste no chão.`, 'Salta no instante em que ele te acerta: levas menos knockback e não ficas preso no combo.');
      else if (r >= 0.5) good.push(`Jump reset em ${pct(s.jr, s.kb)}% dos golpes que levaste no chão.`);
    }
    if (s.hits >= 5 && s.crits / s.hits < 0.15) add('melee', 2, 'Poucos críticos', `Só ${pct(s.crits, s.hits)}% dos teus ${s.hits} golpes foram críticos (ele fez ${q.crits}).`, 'Salta, larga a direção para cortar o sprint e bate a cair, com a barra cheia: tira 50% mais.');
    else if (s.hits >= 4 && s.crits / s.hits >= 0.4) good.push(`Bons críticos: ${pct(s.crits, s.hits)}% dos golpes.`);
    if (s.full >= 8 && s.fullMiss / s.full > 0.45) add('melee', s.fullMiss / s.full > 0.6 ? 3 : 2, 'Golpes que não entraram', `${s.fullMiss} dos ${s.full} golpes com a barra cheia não lhe tiraram vida.`, 'Depois de cada golpe ele fica meio segundo invencível: espera, e bate quando ele volta a entrar.');
    if (s.hits >= 5) {
      const r = s.sprintHits / s.hits;
      if (r + s.crits / s.hits < 0.35) add('melee', r < 0.15 ? 3 : 2, 'Poucos golpes com sprint', `Só ${pct(s.sprintHits, s.hits)}% dos teus golpes saíram com sprint.`, 'Depois de um golpe com sprint, larga a direção e volta a carregar (w-tap): o golpe seguinte empurra mais.');
      else if (r >= 0.7) good.push(`W-tap: ${pct(s.sprintHits, s.hits)}% dos golpes com sprint.`);
    }
    const longest = Math.max(0, ...q.combos);
    if (q.combos.length >= 2 || longest >= 5) add('melee', longest >= 6 ? 3 : 2, 'Levaste combos', `Ele fez-te ${q.combos.length} combo(s) de 3 ou mais golpes; o maior foi de ${longest}.`, 'Salta no momento do golpe e não fujas em linha reta.');
    if (s.best >= 4) good.push(`Melhor combo: ${s.best} golpes seguidos.`);
    const ra = avg(s.reach);
    if (s.reach.length >= 4 && ra >= 2.5) good.push(`Bom espaçamento: bateste em média a ${n2(ra)} blocos.`);
    out.sort((x, y) => y.sev - x.sev);
    const P = [0, 8, 18, 30], cats = { dano: 100, melee: 100 };
    for (const x of out) cats[x.cat] = Math.max(5, cats[x.cat] - P[x.sev]);
    const won = g.over === me;
    const mean = (cats.dano * 1.3 + cats.melee * 1.2) / 2.5;
    const score = Math.round(0.7 * mean + (won ? 30 : 0));
    return {
      won, score, grade: gradeOf(score), findings: out, strengths: good,
      cats: [['Dano e trocas', cats.dano], ['Golpes', cats.melee]],
      numbers: [['Golpes (tu / ele)', `${s.hits} / ${q.hits}`], ['Críticos (tu / ele)', `${s.crits} / ${q.crits}`], ['Golpes com sprint', `${pct(s.sprintHits, s.hits)}%`],
        ['Melhor combo (tu / ele)', `${s.best} / ${q.best}`], ['Jump reset', `${s.jr} de ${s.kb}`], ['Alcance médio', s.reach.length ? `${n2(ra)} blocos` : '—'],
        ['Dano dado / levado', `${n1(s.dealt)} / ${n1(s.taken)}`], ['Duração', `${n1(g.t / 20)} s`]]
    };
  }

  return { HALF, REACH, COOLDOWN, create, step, charge, edge, Mind, report, gradeOf };
});
