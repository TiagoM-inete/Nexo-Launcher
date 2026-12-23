/* Nexo — o duelo jogável da abertura: comandos, câmara, som, contagem e relatório. */
(function () {
  'use strict';
  const D = window.NexoDuelo, { Cena, LEVEL, load } = window.NexoCena, LV = window.NEXO_DATA.levels;
  const IDS = ['HT5', 'HT4', 'HT3', 'HT2', 'HT1'];
  const $ = s => document.querySelector(s);
  const hero = $('#inicio'), canvas = $('#duelo'), cena = new Cena(canvas);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const save = { get(k, d) { try { return JSON.parse(localStorage.getItem('nexo-site:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('nexo-site:' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } } };
  let level = IDS.includes(save.get('nivel')) ? save.get('nivel') : 'HT5';
  const EASE = { HT5: 7, HT4: 3 }; // o HT5 e o HT4 esperam um pouco mais, para dar tempo a quem começa
  let mode = 'demo', g, count = 0, acc = 0, last = 0, seen = true, endAt = 0, slow = 1, cam = 0, frame = 0, fundo = null, warned = 0, lost = [20, 20];
  const keys = new Set();
  let jump = false, hit = false, sound = false, audio = null;

  // ---------- som (só depois de o ligares) ----------
  function beep(f, t, type, v, to) {
    if (!sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), a = audio.createGain(), n = audio.currentTime;
      o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + t);
      a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(0.001, n + t);
      o.connect(a).connect(audio.destination); o.start(); o.stop(n + t);
    } catch { sound = false; }
  }

  function fresh() {
    g = D.create();
    g.mindB = new D.Mind(LV[level], 'b', null, EASE[level]);
    slow = 1; endAt = 0; acc = 0; cam = 0; lost = [20, 20]; warned = 0;
    cena.parts = []; cena.texts = [];
  }

  function setMode(m) {
    mode = m;
    hero.dataset.mode = m;
    keys.clear(); jump = hit = false;
  }

  async function play() {
    if (hero.dataset.espera) return;
    if (window.innerWidth) hero.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    hero.dataset.espera = '1';
    try { fundo = await load(level); } catch { $('#estado').textContent = 'Não foi possível carregar o duelo. Vê a tua ligação e tenta outra vez.'; delete hero.dataset.espera; hero.dataset.erro = '1'; return; }
    delete hero.dataset.espera; delete hero.dataset.erro;
    fresh();
    count = 3 * 20 + 10;
    setMode('play');
    canvas.focus({ preventScroll: true });
    $('#estado').textContent = `Luta contra o bot ${level}. Anda com A e D, salta com W ou espaço, bate com J ou com o rato.`;
  }
  function leave() { fresh(); setMode('demo'); }

  function finish() {
    const r = D.report(g, 'a');
    const beaten = new Set(save.get('vencidos', []));
    if (r.won) { beaten.add(level); save.set('vencidos', [...beaten]); }
    const next = r.won && level !== 'HT1' ? IDS[IDS.indexOf(level) + 1] : null;
    const el = $('#relatorio');
    el.innerHTML = `<div class="rp-top"><span class="nota n${r.grade}">${r.grade}</span><div><h2 id="rp-t" tabindex="-1">${r.score}/100 · ${r.won ? 'Vitória' : 'Derrota'} contra o ${level}</h2><p>Sword · ${r.numbers[7][1]} · ${r.findings.length} erro${r.findings.length === 1 ? '' : 's'} e ${r.strengths.length} ponto${r.strengths.length === 1 ? '' : 's'} forte${r.strengths.length === 1 ? '' : 's'}</p></div></div>
      <div class="rp-cats">${r.cats.map(([n, v]) => `<div><span>${n}</span><i class="barra ${v >= 80 ? 'boa' : v >= 55 ? 'media' : 'fraca'}"><b style="width:${v}%"></b></i><span class="num">${v}</span></div>`).join('')}</div>
      <div class="rp-lista">${r.findings.slice(0, 3).map(f => `<div><span class="sev s${f.sev}">${f.level}</span><p><b>${f.title}</b> ${f.detail}<span>${f.fix}</span></p></div>`).join('') || '<p class="calmo">Sem erros claros nesta luta.</p>'}${r.strengths.slice(0, 2).map(s => `<div><span class="sev ok">bem</span><p>${s}</p></div>`).join('')}</div>
      <details><summary>Os números</summary><dl>${r.numbers.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></details>
      <div class="rp-acoes">${next ? `<button class="btn cheio" data-nivel="${next}">Lutar contra o ${next}</button><button class="btn" data-nivel="${level}">Repetir</button>` : `<button class="btn cheio" data-nivel="${level}">Lutar outra vez</button>${!r.won && level !== 'HT5' ? `<button class="btn" data-nivel="${IDS[IDS.indexOf(level) - 1]}">Tentar o ${IDS[IDS.indexOf(level) - 1]}</button>` : ''}`}<button class="btn leve" data-sair>Fechar</button></div>
      <p class="rp-nota">Esta nota segue as regras do relatório do launcher, numa luta simplificada vista de lado.</p>`;
    setMode('report');
    paintLevels();
    $('#rp-t').focus({ preventScroll: true });
  }

  function events() {
    for (const e of g.events) {
      if (e.type === 'hit') {
        cena.burst(e.x, e.y, e.crit ? 14 : 7, e.crit ? ['#fff3b0', '#ffd257', '#ffffff'] : ['#ff7a66', '#e5443a', '#ffd0c4'], e.crit ? 1.7 : 1.1);
        if (mode === 'play') {
          cena.pop(e.x, e.y + 1.1, e.crit ? 'Crítico' : e.sprint ? 'Sprint' : String(Math.round(e.dmg * 10) / 10).replace('.', ','), e.crit ? '#ffd257' : e.who === 'a' ? '#ffffff' : '#ff9c94');
          if (e.combo >= 3) cena.pop(e.x, e.y + 1.9, `${e.combo}×`, e.who === 'a' ? '#7fe0b0' : '#ff9c94', true);
        }
        cena.shake = still ? 0 : e.crit ? 9 : 5;
        beep(e.crit ? 420 : 240, 0.13, 'square', 0.05, e.crit ? 900 : 90);
      } else if (e.type === 'miss' && mode === 'play') { beep(160, 0.08, 'triangle', 0.05, 80); if (e.who === 'a' && e.blocked && g.t > warned) { warned = g.t + 50; cena.pop(g.b.x, g.b.y + 1.7, 'Ainda invencível', '#e6e0ee'); } }
      else if (e.type === 'over') { const l = e.who === 'a' ? g.b : g.a; cena.burst(l.x, 1, 40, ['#ffffff', '#cfd2da', '#ff9c94'], 2); slow = 0.25; endAt = 46; beep(e.who === 'a' ? 520 : 200, 0.5, 'triangle', 0.08, e.who === 'a' ? 1040 : 70); }
    }
    g.events.length = 0;
  }

  function input() {
    const r = keys.has('r') ? 1 : 0, l = keys.has('l') ? 1 : 0;
    const out = { move: r - l, jump, attack: hit };
    jump = hit = false;
    return out;
  }

  function tick() {
    if (mode === 'play' && count > 0) {
      if (count % 20 === 10) beep(count > 20 ? 330 : 660, 0.12, 'square', 0.04);
      count--;
      g.a.cd = g.b.cd = 99;
      return;
    }
    if (g.over) { if (--endAt <= 0) { if (mode === 'play') finish(); } return; }
    g.b.px0 = g.b.x; g.a.px0 = g.a.x; g.b.py0 = g.b.y; g.a.py0 = g.a.y;
    D.step(g, input(), g.mindB.act(g));
    events();
  }

  const lerp = (f, k) => ({ ...f, x: f.px0 === undefined ? f.x : f.px0 + (f.x - f.px0) * k, y: f.py0 === undefined ? f.y : f.py0 + (f.y - f.py0) * k });

  function draw(k) {
    cena.begin();
    if (mode === 'demo' || !fundo) { if (!still) cena.embers(); cena.front(0); return; }
    const a = lerp(g.a, k), b = lerp(g.b, k), lim = cena.limit(D.HALF);
    const want = Math.max(-lim, Math.min(lim, a.x * 0.6 + b.x * 0.4));
    cam += (want - cam) * 0.08;
    cena.back(fundo, cam);
    const fall = g.over ? Math.min(1, (46 - endAt + k) / 26) : 0;
    const order = b.swing < a.swing ? [a, b] : [b, a];
    for (const f of order) cena.fighter({ ...f, swing: f.swing + k }, cam, f === b ? level : 'eu', g.over && f.hp <= 0 ? fall || 0.01 : 0);
    const near = Math.abs(a.x - b.x) * cena.b < 70 && Math.abs(a.y - b.y) < 0.5;
    if (b.hp > 0) cena.label(b, cam, level, LEVEL[level]);
    if (a.hp > 0) cena.label(a, cam, 'Tu', '#fff', near ? 28 : 0);
    cena.front(cam);
    if (mode === 'play') hud(a, b);
  }

  function hud(a, b) {
    const G = cena.g, w = cena.w, bw = Math.min(360, (w - 60) / 2), x0 = Math.max(18, w / 2 - bw - 26), top = 104;
    [a, b].forEach((f, i) => { lost[i] = Math.max(f.hp, lost[i] - 0.12); });
    cena.life(x0, top, bw, 'Tu', '#fff', a.hp, lost[0], false);
    cena.life(w - x0 - bw, top, bw, level, LEVEL[level], b.hp, lost[1], true);
    const c = D.charge(a), small = w < 720, W = small ? bw : 150, x = small ? x0 : Math.max(12, cena.px(a.x, cam) - W / 2), y = small ? top + 34 : cena.floor + 0.42 * cena.b;
    G.fillStyle = 'rgba(16,10,22,.7)'; G.beginPath(); G.roundRect(x - 3, y - 3, W + 6, 14, 5); G.fill();
    G.fillStyle = c > 0.9 ? '#ffd27a' : 'rgba(255,255,255,.7)'; G.beginPath(); G.roundRect(x, y, Math.max(2, W * c), 8, 3); G.fill();
    if (count > 0) { const n = Math.ceil((count - 10) / 20); cena.text(n > 0 ? String(n) : 'Luta!', w / 2, cena.h * 0.42, '#fff', 92); }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!seen || document.hidden) { last = now; return; }
    const dt = Math.min(100, now - last);
    last = now;
    acc += dt * slow;
    while (acc >= 50) { acc -= 50; tick(); }
    if (++frame % 2 && dt < 10) return; // ecrãs de 120 Hz ou mais não precisam de cada frame
    draw(Math.min(1, acc / 50));
  }

  function size() {
    const r = hero.getBoundingClientRect();
    cena.resize(r.width, r.height);
    draw(1);
  }

  function paintLevels() {
    const beaten = new Set(save.get('vencidos', []));
    document.querySelectorAll('[data-niveis]').forEach(box => {
      box.innerHTML = IDS.map(id => `<button type="button" role="radio" aria-checked="${id === level}" class="tier ${id}" data-nivel-escolha="${id}" tabindex="${id === level ? 0 : -1}">${id}${beaten.has(id) && box.dataset.niveis === 'jogo' ? '<span class="vencido" title="Já o venceste">✓</span>' : ''}</button>`).join('');
    });
  }
  function choose(id) {
    if (!IDS.includes(id)) return;
    level = id;
    save.set('nivel', id);
    paintLevels();
    if (fundo) load(id).catch(() => {});
    document.dispatchEvent(new CustomEvent('nivel', { detail: id }));
  }

  // ---------- comandos ----------
  const MAP = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  addEventListener('keydown', e => {
    if (mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) { if (mode === 'report' && e.key === 'Escape') leave(); return; }
    if (e.code === 'Escape') { leave(); return; }
    if (MAP[e.code]) keys.add(MAP[e.code]);
    else if (['KeyW', 'ArrowUp', 'Space'].includes(e.code)) { if (!e.repeat) jump = true; }
    else if (['KeyJ', 'KeyK', 'Enter'].includes(e.code)) { if (!e.repeat) hit = true; }
    else return;
    e.preventDefault();
  });
  addEventListener('keyup', e => { if (MAP[e.code]) keys.delete(MAP[e.code]); });
  addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointerdown', e => { if (mode === 'play' && e.pointerType !== 'touch') { e.preventDefault(); hit = true; } });
  document.querySelectorAll('[data-toque]').forEach(b => {
    const k = b.dataset.toque;
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); if (k === 'l' || k === 'r') keys.add(k); else if (k === 'j') jump = true; else hit = true; });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => keys.delete(k));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-nivel-escolha]');
    if (c) { const box = c.parentElement; choose(c.dataset.nivelEscolha); box.querySelector('[aria-checked=true]').focus(); return; }
    const n = e.target.closest('[data-nivel]');
    if (n) { choose(n.dataset.nivel); play(); return; }
    if (e.target.closest('[data-lutar]')) { e.preventDefault(); play(); return; }
    if (e.target.closest('[data-sair]')) { leave(); $('#lutar').focus({ preventScroll: true }); }
  });
  document.addEventListener('keydown', e => {
    const c = e.target.closest && e.target.closest('[data-nivel-escolha]');
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!c || !d || mode === 'play') return;
    e.preventDefault();
    const box = c.parentElement;
    choose(IDS[(IDS.indexOf(level) + d + 5) % 5]);
    box.querySelector('[aria-checked=true]').focus();
  });
  $('#som').addEventListener('click', e => { sound = !sound; e.currentTarget.setAttribute('aria-pressed', sound); e.currentTarget.textContent = sound ? 'Som ligado' : 'Som desligado'; beep(500, 0.1, 'square', 0.04); });

  // na abertura, o rato inclina o render e um clique solta faíscas
  const cen = $('#cenario');
  if (!still) hero.addEventListener('pointermove', e => { if (mode !== 'demo' || e.pointerType === 'touch') return; const q = hero.getBoundingClientRect(); cen.style.transform = `scale(1.045) translate(${((0.5 - (e.clientX - q.left) / q.width) * 1.8).toFixed(2)}%, ${((0.5 - (e.clientY - q.top) / q.height) * 1.6).toFixed(2)}%)`; });
  if (!still) hero.addEventListener('pointerdown', e => { if (mode !== 'demo' || e.target.closest('button,a')) return; const q = hero.getBoundingClientRect(); cena.burst((e.clientX - q.left - cena.w / 2) / cena.b, (cena.floor - (e.clientY - q.top)) / cena.b, 16, ['#fff3b0', '#ffd257', '#8ff0ea'], 1.5); });
  // o duelo só se descarrega quando mostras interesse nele
  for (const ev of ['pointerenter', 'focus']) $('#lutar').addEventListener(ev, () => load(level).catch(() => {}), { once: true });

  window.NexoJogo = { get level() { return level; }, get mode() { return mode; }, choose, play, Cena };
  paintLevels();
  fresh();
  setMode('demo');
  const seenBy = new IntersectionObserver(es => { seen = es[0].isIntersecting; }, { threshold: 0.05 });
  seenBy.observe(hero);
  const sizeBy = new ResizeObserver(size);
  sizeBy.observe(hero);
  size();
  if (still) { draw(1); const run = loop; const start = () => { if (mode === 'play') { last = performance.now(); requestAnimationFrame(run); } }; new MutationObserver(start).observe(hero, { attributes: true, attributeFilter: ['data-mode'] }); }
  else requestAnimationFrame(t => { last = t; loop(t); });
})();
