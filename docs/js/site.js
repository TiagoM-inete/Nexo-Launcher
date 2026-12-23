/* Nexo — as partes interativas do site, uma por secção. */
(function () {
  'use strict';
  const S = window.NEXO_SITE, DT = window.NEXO_DATA, T = window.NexoTiers;
  const LEVEL = { HT5: '#b9bbc1', HT4: '#9fb4cc', HT3: '#e0a274', HT2: '#e4e7ee', HT1: '#f2cd5c' };
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const IDS = ['HT5', 'HT4', 'HT3', 'HT2', 'HT1'];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pt = v => String(v).replace('.', ',');
  const part = (name, fn) => { try { fn(); } catch (e) { console.error('Nexo: ' + name, e); } }; // uma parte que falhe não leva as outras

  // ---------- ligações e versão ----------
  part('ligações', () => {
    $$('[data-v]').forEach(e => { e.textContent = S.version; });
    const files = { setup: `NexoSetup-${S.version}.exe`, portable: `Nexo-Launcher-${S.version}.exe` };
    $$('[data-ficheiro]').forEach(e => { e.textContent = files[e.dataset.ficheiro]; });
    let missing = false;
    $$('[data-link]').forEach(a => {
      const url = S.links[a.dataset.link], dl = a.classList.contains('btn');
      if (/^https:\/\//.test(url || '')) a.href = url;
      else if (dl) { missing = true; a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); const s = $('small', a); if (s) s.textContent = 'Em breve'; }
      else a.hidden = true;
    });
    $('#sem-links').hidden = !missing;
    const ua = navigator.userAgent;
    $('#outro-so').hidden = /Windows/.test(ua);
  });

  // ---------- abertura: o rato inclina o render ----------
  part('abertura', () => {
    const hero = $('#inicio'), pic = $('#cenario');
    if (still) return;
    hero.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const q = hero.getBoundingClientRect();
      pic.style.transform = `scale(1.045) translate(${((0.5 - (e.clientX - q.left) / q.width) * 1.8).toFixed(2)}%, ${((0.5 - (e.clientY - q.top) / q.height) * 1.6).toFixed(2)}%)`;
    });
  });

  // ---------- topo ----------
  part('topo', () => {
    const nav = $('#nav'), btn = $('#menu');
    const open = v => { nav.classList.toggle('aberto', v); btn.setAttribute('aria-expanded', v); };
    btn.addEventListener('click', () => open(!nav.classList.contains('aberto')));
    nav.addEventListener('click', () => open(false));
    const links = $$('a', nav), spy = new IntersectionObserver(es => es.forEach(e => {
      const a = links.find(l => l.hash === '#' + e.target.id);
      if (a) a.setAttribute('aria-current', e.isIntersecting);
    }), { rootMargin: '-45% 0px -54% 0px' });
    $$('main > section[id]').forEach(s => spy.observe(s));
  });

  // ---------- o launcher verdadeiro ----------
  part('launcher', () => {
    const PAGES = [['home', 'Início', 'O Início junta os teus clientes, a arena local, a sessão e os módulos ligados.'], ['arena', 'Arena de treino', 'Escolhe o modo, o nível do bot e o ping. O relatório de cada luta fica aqui.'], ['tiers', 'Tiers', 'O teu tier em cada modo e o top 20 de quem tem licença.'], ['lutas', 'Lutas', 'As lutas medidas pelo mod: forma em cada kit, erros que se repetem e o relatório de cada uma.'], ['theme', 'Tema', 'Muda a cor de destaque e vê o launcher mudar.']];
    const stage = $('#palco'), box = $('#janela'), W = 1280, H = 800;
    let frame = null, ready = false, want = 'home';
    $('#visita').innerHTML = PAGES.map(([id, n]) => `<button class="btn" data-pagina="${id}" aria-pressed="${id === 'home'}">${n}</button>`).join('');
    const fit = () => {
      const k = Math.max(frame ? 0.56 : 0, box.clientWidth / W);
      stage.style.width = `${W * k}px`;
      stage.style.height = `${H * k}px`;
      if (frame) frame.style.transform = `scale(${k})`;
    };
    const send = () => { if (ready) frame.contentWindow.postMessage({ nexoPagina: want }, '*'); };
    const load = () => {
      if (frame) return;
      frame = document.createElement('iframe');
      frame.title = 'Interface do Nexo com dados de exemplo';
      frame.src = 'launcher/index.html';
      const b = $('#abrir');
      b.textContent = 'A abrir…';
      b.disabled = true;
      stage.append(frame);
      frame.style.cssText = 'position:absolute;inset:0;opacity:0';
      fit();
    };
    addEventListener('message', e => {
      if (!frame || e.source !== frame.contentWindow || !e.data || !e.data.nexoPronto) return;
      ready = true;
      $('img', stage).remove();
      $('#abrir').remove();
      frame.style.opacity = 1;
      send();
    });
    $('#abrir').addEventListener('click', load);
    $('#visita').addEventListener('click', e => {
      const b = e.target.closest('[data-pagina]');
      if (!b) return;
      want = b.dataset.pagina;
      $$('button', e.currentTarget).forEach(x => x.setAttribute('aria-pressed', x === b));
      $('#visita-nota').textContent = PAGES.find(p => p[0] === want)[2];
      load();
      send();
    });
    const ro = new ResizeObserver(fit);
    ro.observe(box);
  });

  // ---------- o bot ----------
  part('bot', () => {
    const ROWS = [['Tempo de reação', 'reaction', 330, v => `${v} ms`], ['Erro de mira', 'aimNoise', 7.5, v => `${pt(v)}°`], ['Golpes que falha', 'miss', 0.22, v => `${pt(Math.round(v * 1000) / 10)}%`],
      ['Prepara o crítico', 'crit', 1, v => `${Math.round(v * 100)}%`], ['W-tap', 'wtap', 1, v => `${Math.round(v * 100)}%`], ['Jump reset', 'jumpReset', 1, v => `${Math.round(v * 100)}%`], ['Hábitos dos HT1', 'pro', 1, v => `${Math.round(v * 100)}%`]];
    const box = $('#medidas');
    box.innerHTML = ROWS.map(([n, k]) => `<div data-k="${k}"><span>${n}</span><i class="barra"><b></b></i><span class="num"></span></div>`).join('');
    const c = $('#mira'), g = c.getContext('2d');
    let shots = [], timer = 0, aimId = '';
    const bots = {};
    const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
    const PX = 13.5; // píxeis do desenho por grau
    function drawAim(n, color) {
      g.clearRect(0, 0, 560, 560);
      const bot = bots[aimId];
      if (bot && bot.complete && bot.naturalWidth) { g.globalAlpha = 0.82; g.drawImage(bot, 8, -6, 526, 582); g.globalAlpha = 1; }
      g.strokeStyle = 'rgba(255,255,255,.24)'; g.lineWidth = 2;
      for (const d of [5, 10, 15]) { g.beginPath(); g.arc(280, 250, d * PX, 0, 7); g.stroke(); }
      g.fillStyle = '#b9bbc1'; g.font = '18px "JetBrains Mono", monospace';
      for (const d of [5, 10, 15]) g.fillText(`${d}°`, 286, 250 - d * PX - 6);
      for (let i = 0; i < n; i++) { const [x, y] = shots[i]; g.beginPath(); g.arc(280 + x, 250 + y, 6, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#d63d35'; g.stroke(); }
      g.globalAlpha = 1;
    }
    function show(id) {
      aimId = id;
      if (!bots[id]) { const im = bots[id] = new Image(); im.onload = () => { if (aimId === id) drawAim(n, col); }; im.src = `img/bots/${id}.webp`; }
      const L = DT.levels[id], col = LEVEL[id];
      box.style.setProperty('--cor', col);
      for (const [, k, max, f] of ROWS) { const r = $(`[data-k=${k}]`, box); $('b', r).style.width = `${(100 * L[k]) / max}%`; $('.num', r).textContent = f(L[k]); }
      $('#bot-frase').textContent = T.LEVEL_INFO[id];
      $('#mira-nota').textContent = `Onde o ${id} aponta em 60 golpes, com um erro de ${pt(L.aimNoise)}°.`;
      shots = Array.from({ length: 60 }, () => [gauss() * L.aimNoise * PX * 0.7, gauss() * L.aimNoise * PX * 0.7]);
      clearInterval(timer);
      let n = still ? 60 : 0;
      drawAim(n, col);
      if (!still) timer = setInterval(() => { n += 2; drawAim(n, col); if (n >= 60) clearInterval(timer); }, 30);
    }
    const pick = $('#nivel');
    const choose = (id, focus) => { pick.innerHTML = IDS.map(x => `<button type="button" role="radio" aria-checked="${x === id}" class="tier ${x}" data-id="${x}" tabindex="${x === id ? 0 : -1}">${x}</button>`).join(''); if (focus) $('[aria-checked=true]', pick).focus(); show(id); };
    pick.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) choose(b.dataset.id, true); });
    pick.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], b = e.target.closest('[data-id]');
      if (!d || !b) return;
      e.preventDefault();
      choose(IDS[(IDS.indexOf(b.dataset.id) + d + 5) % 5], true);
    });
    choose('HT5');
  });

  // ---------- teste de reação ----------
  part('reação', () => {
    const b = $('#luz'), ruler = $('#regua'), MAX = 420;
    let st = 'pronto', times = [], t0 = 0, timer = 0;
    const set = (s, a, c) => { st = s; b.dataset.estado = s; b.innerHTML = `<b>${a}</b><span>${c}</span>`; };
    const avg = () => Math.round(times.reduce((a, x) => a + x, 0) / times.length);
    function paint() {
      ruler.innerHTML = IDS.map(id => `<span class="${id}" style="left:${(100 * DT.levels[id].reaction) / MAX}%"><i>${id}<br>${DT.levels[id].reaction} ms</i></span>`).join('') + (times.length ? `<span class="eu" style="left:${Math.min(100, (100 * avg()) / MAX)}%"><i>Tu, ${avg()} ms</i></span>` : '');
    }
    const arm = () => { set('espera', 'Espera…', `Tentativa ${times.length + 1} de 5`); timer = setTimeout(() => { set('ja', 'Já!', 'Clica'); requestAnimationFrame(() => { t0 = performance.now(); }); t0 = performance.now(); }, 1100 + Math.random() * 2400); };
    function press() {
      if (st === 'pronto' || st === 'fim') { times = []; paint(); arm(); }
      else if (st === 'espera') { clearTimeout(timer); set('cedo', 'Cedo de mais', 'Clica para repetir esta tentativa'); }
      else if (st === 'cedo' || st === 'entre') arm();
      else if (st === 'ja') {
        times.push(Math.round(performance.now() - t0));
        paint();
        if (times.length < 5) set('entre', `${times[times.length - 1]} ms`, 'Clica para a próxima');
        else {
          const m = avg(), beat = IDS.filter(id => m < DT.levels[id].reaction).pop();
          set('fim', `${m} ms de média`, beat ? `Mais rápido do que o ${beat}. Clica para repetir.` : 'O HT5 ainda reage antes de ti. Clica para repetir.');
        }
      }
    }
    b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); b.focus(); press(); });
    b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } });
    paint();
  });

  // ---------- kits ----------
  part('kits', () => {
    const tabs = $('#modos'), out = $('#kit');
    const item = id => `img/itens/${id.replace(':', '-')}.webp`;
    const ICON = { vanilla: 'end_crystal', uhc: 'lava_bucket', pot: 'splash_potion:strong_healing', nethpot: 'netherite_helmet', smp: 'shield', sword: 'diamond_sword', axe: 'diamond_axe', mace: 'mace', spear: 'diamond_spear', secretwars: 'cobweb' };
    tabs.innerHTML = DT.kits.map(k => `<button role="tab" id="t-${k.id}" aria-controls="kit" data-kit="${k.id}"><img src="${item(ICON[k.id])}" alt="">${k.name}</button>`).join('');
    const cell = s => (s ? `<button class="slot" type="button" data-n="${esc(s[3])}" data-c="${s[2]}" data-e="${esc(s[4])}" aria-label="${esc(s[3])}${s[2] > 1 ? `, ${s[2]}` : ''}${s[4] ? `, ${esc(s[4])}` : ''}"><img src="${item(s[1])}" alt="">${s[2] > 1 ? `<span>${s[2]}</span>` : ''}</button>` : '<span class="slot"></span>');
    const info = b => { $$('.on', out).forEach(x => x.classList.remove('on')); b.classList.add('on'); $('.item', out).innerHTML = `<b>${esc(b.dataset.n)}${b.dataset.c > 1 ? ` ×${b.dataset.c}` : ''}</b><span>${esc(b.dataset.e || (b.dataset.n.startsWith('Po') ? 'Poção' : 'Sem encantamentos'))}</span>`; };
    function show(id) {
      const k = DT.kits.find(x => x.id === id), by = Object.fromEntries(k.slots.map(s => [s[0], s]));
      const range = (p, n) => Array.from({ length: n }, (_, i) => cell(by[`${p}.${i}`])).join('');
      $$('button', tabs).forEach(b => { const on = b.dataset.kit === id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
      out.setAttribute('aria-labelledby', `t-${id}`);
      const inv = k.slots.some(s => s[0].startsWith('inventory'));
      out.innerHTML = `<div class="mochila"><div>${['head', 'chest', 'legs', 'feet'].map(s => cell(by[`armor.${s}`])).join('')}${by['weapon.offhand'] ? cell(by['weapon.offhand']) : ''}</div>${inv ? `<div>${range('inventory', 27)}</div>` : ''}<div>${range('hotbar', 9)}</div></div>
        <div><h3>${k.name}, a ${k.ft} vitórias</h3><p>${esc(k.desc)}</p><div class="item"></div><h4>Como o bot joga este modo</h4><p>${k.styles.join(', ')}.</p><h4>O que treinar</h4><ul>${k.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
      info($('.mochila > div:last-child button.slot', out));
    }
    for (const ev of ['pointerover', 'focusin', 'click']) out.addEventListener(ev, e => { const b = e.target.closest('button.slot'); if (b) info(b); });
    tabs.addEventListener('click', e => { const b = e.target.closest('[data-kit]'); if (b) show(b.dataset.kit); });
    tabs.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], bs = $$('button', tabs), i = bs.indexOf(document.activeElement);
      if (!d || i < 0) return;
      e.preventDefault();
      const n = bs[(i + d + bs.length) % bs.length];
      show(n.dataset.kit); n.focus();
    });
    show('secretwars');
  });

  // ---------- ranked: o mesmo código do launcher (js/tiers.js) ----------
  part('ranked', () => {
    let past = [T.emptyState()];
    const now = () => past[past.length - 1], svg = $('#grafico');
    $('#escada').innerHTML = T.TIERS.map((t, i) => `<li class="${t}" data-t="${t}" style="--n:${i}"><span>${t}</span><small>${T.TIER_POINTS[t]} pt${T.TIER_POINTS[t] > 1 ? 's' : ''}</small></li>`).join('');
    function chart() {
      const w = svg.clientWidth, h = svg.clientHeight, pts = past.filter(s => s.rating !== null).map(s => s.rating).slice(-24);
      const lo = 850, hi = 1950, y = v => h - 22 - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (h - 34), x = i => 52 + (i * (w - 70)) / Math.max(1, Math.max(8, pts.length) - 1);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const grid = [1000, 1200, 1400, 1600, 1800].map(v => `<line x1="52" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="#2e3034"/><text x="0" y="${y(v) + 4}" fill="#92949c" font-size="13" font-family="JetBrains Mono, monospace">${T.tierOf(v)}</text>`).join('');
      const line = pts.length ? `<polyline fill="none" stroke="#ffd27a" stroke-width="2.5" stroke-linejoin="round" points="${pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/><circle cx="${x(pts.length - 1)}" cy="${y(pts[pts.length - 1])}" r="5" fill="#ffd27a"/><text x="${Math.min(w - 44, x(pts.length - 1) + 10)}" y="${y(pts[pts.length - 1]) - 10}" fill="#ececee" font-size="15" font-family="JetBrains Mono, monospace">${pts[pts.length - 1]}</text>` : `<text x="${(w + 52) / 2}" y="${h / 2 - 8}" text-anchor="middle" fill="#b9bbc1" font-size="15" font-family="Instrument Sans, sans-serif">Os pontos aparecem no fim da colocação</text>`;
      svg.innerHTML = grid + line;
    }
    function paint() {
      const s = now(), d = T.describe(s), pl = s.placement;
      $('#jogos').innerHTML = Array.from({ length: 5 }, (_, i) => { const p = pl[i], cur = !d.placed && i === pl.length, id = p ? p.level : cur ? d.next : ''; return `<li class="${id} ${p ? (p.s ? 'v' : 'd') : cur ? 'agora' : ''}">${id || '·'}<small>${p ? (p.s ? 'Vitória' : 'Derrota') : cur ? 'A seguir' : `Jogo ${i + 1}`}</small></li>`; }).join('');
      const h = s.history[0];
      $('#sim-frase').textContent = d.placed
        ? (h && h.delta !== null ? `${h.s ? 'Vitória' : 'Derrota'} contra o ${h.level}: ${h.delta > 0 ? '+' : ''}${h.delta} pontos. Estás no ${d.tier}, com ${d.rating}.` : `Colocação feita: ${d.tier}, com ${d.rating} pontos. Continua a jogar para subir.`)
        : pl.length ? `Faltam ${d.left} jogo${d.left === 1 ? '' : 's'}. O próximo é contra o ${d.next}.` : 'Achas que ganhavas ao HT3? Escolhe o resultado do primeiro jogo.';
      $$('#escada li').forEach(l => l.classList.toggle('aqui', l.dataset.t === d.tier));
      $('#anular').disabled = past.length < 2;
      chart();
    }
    const game = s => { past.push(T.applyGame(now(), { level: T.nextLevel(now()), s, at: past.length }).state); paint(); };
    $('#ganhei').addEventListener('click', () => game(1));
    $('#perdi').addEventListener('click', () => game(0));
    $('#anular').addEventListener('click', () => { if (past.length > 1) past.pop(); paint(); });
    $('#recomecar').addEventListener('click', () => { past = [T.emptyState()]; paint(); });
    const ro = new ResizeObserver(chart);
    ro.observe(svg);
    paint();
  });

  // ---------- o mod ----------
  part('mod', () => {
    const root = $('#jogo-mod');
    let streamer = false;
    const names = () => $$('[data-nome]', root).forEach(e => { e.textContent = streamer ? '???' : e.dataset.nome; });
    let hits = 14, theirs = 9, combo = 3, secs = 42;
    const panel = $('#mod-painel');
    const paint = () => { panel.innerHTML = `<p>vs ${streamer ? '???' : 'Kubix'}<span>0:${String(secs).padStart(2, '0')}</span></p><dl>${[['Golpes', `${hits}/${theirs}`, hits >= theirs ? 'g' : ''], ['CPS', 7 + (secs % 4), ''], ['Combo', combo, ''], ['Alcance', pt((2.6 + (secs % 5) / 14).toFixed(2)), '']].map(([k, v, c]) => `<div><dt>${k}</dt><dd class="${c}">${v}</dd></div>`).join('')}</dl>`; };
    let vis = false;
    const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; });
    io.observe(root);
    if (!still) setInterval(() => { if (!vis || document.hidden) return; secs = secs >= 59 ? 1 : secs + 1; if (secs === 1) { hits = theirs = combo = 0; } if (secs % 2) { hits++; combo++; } else if (secs % 5 === 0) { theirs++; combo = 0; } paint(); }, 1000);
    const press = (id, fn) => $(id).addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); fn(on); });
    const say = t => { $('#mod-frase').textContent = t; };
    press('#c-streamer', on => { streamer = on; names(); paint(); say(on ? 'Os nomes dos outros e os ranks passam a ???, só no teu ecrã.' : 'Os nomes voltaram.'); });
    press('#c-painel', on => { panel.hidden = !on; say(on ? 'O painel mostra os teus números durante a luta.' : 'Sem painel, o relatório continua a ser feito.'); });
    press('#c-janela', on => { $('#mod-janela').hidden = !on; say(on ? 'A tecla N abre a página Lutas e o relatório sem saíres do jogo.' : ''); });
    addEventListener('keydown', e => { if (vis && e.code === 'KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) $('#c-janela').click(); });
    names();
    paint();
  });

  // ---------- módulos: teclas, CPS e mira ----------
  part('módulos', () => {
    const K = [['w', 'W', 'KeyW', 'w'], ['a', 'A', 'KeyA'], ['s', 'S', 'KeyS'], ['d', 'D', 'KeyD']];
    const box = $('#teclas');
    box.innerHTML = K.map(([id, n, , c]) => `<button type="button" tabindex="-1" class="${c || ''}" data-t="${id}">${n}</button>`).join('') + '<div class="meio"><button type="button" tabindex="-1" data-t="lmb">Esq</button><button type="button" tabindex="-1" data-t="rmb">Dir</button></div><button type="button" tabindex="-1" class="esp" data-t="sp">espaço</button>';
    const CODE = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', ArrowUp: 'w', ArrowLeft: 'a', ArrowDown: 's', ArrowRight: 'd', Space: 'sp' };
    const light = (k, on) => { const b = $(`[data-t=${k}]`, box); if (b) b.classList.toggle('on', on); };
    let vis = false, clicks = [], best = 0;
    const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; }, { threshold: 0.4 });
    io.observe($('.oficina'));
    const typing = e => /^(INPUT|TEXTAREA|BUTTON|SUMMARY|A)$/.test(e.target.tagName) && e.target.tagName !== 'BODY';
    addEventListener('keydown', e => { const k = CODE[e.code]; if (!vis || !k) return; light(k, true); if (k === 'sp' && !typing(e)) e.preventDefault(); });
    addEventListener('keyup', e => { const k = CODE[e.code]; if (k) light(k, false); });
    addEventListener('blur', () => $$('.on', box).forEach(b => b.classList.remove('on')));
    const click = right => { const n = performance.now(); clicks.push(n); light(right ? 'rmb' : 'lmb', true); setTimeout(() => light(right ? 'rmb' : 'lmb', false), 90); count(); };
    const count = () => { const n = performance.now(); clicks = clicks.filter(t => n - t < 1000); best = Math.max(best, clicks.length); $('#cps').textContent = clicks.length; $('#cps-max').textContent = `máximo ${best}`; };
    $('.mira-caixa').addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-t]');
      if (b && !/mb$/.test(b.dataset.t)) { b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 160); return; }
      click(b ? b.dataset.t === 'rmb' : e.button === 2);
    });
    $('.mira-caixa').addEventListener('contextmenu', e => e.preventDefault());
    setInterval(() => { if (clicks.length) count(); }, 120);

    const COL = ['#ffffff', '#3fe08f', '#ffd27a', '#ff6b60', '#6fc7ff', '#e58bff'];
    const m = { cor: COL[0] };
    $('#m-cor').innerHTML = COL.map((c, i) => `<button type="button" style="background:${c}" data-cor="${c}" aria-label="Cor ${i + 1}" aria-pressed="${!i}"></button>`).join('');
    const draw = () => {
      const v = id => +$(id).value, L = v('#m-tam'), G = v('#m-esp'), W = v('#m-gro'), dot = $('#m-ponto').checked, edge = $('#m-borda').checked;
      const r = [[-W / 2, -G - L, W, L], [-W / 2, G, W, L], [-G - L, -W / 2, L, W], [G, -W / 2, L, W]];
      if (dot) r.push([-W / 2, -W / 2, W, W]);
      $('#of-mira').innerHTML = (edge ? r.map(([x, y, w, h]) => `<rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" fill="#0b0c0e"/>`).join('') : '') + r.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${m.cor}"/>`).join('');
    };
    $('#editor').addEventListener('input', draw);
    $('#editor').addEventListener('submit', e => e.preventDefault());
    $('#m-cor').addEventListener('click', e => { const b = e.target.closest('[data-cor]'); if (!b) return; m.cor = b.dataset.cor; $$('button', e.currentTarget).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    draw();

    const GROUPS = [['Overlays', ['overlays']], ['Treino', ['treino']], ['Sessão e chat', ['sessao', 'chat']], ['Otimizador', ['otimizador']]];
    $('#lista-mod').innerHTML = GROUPS.map(([n, c]) => `<div><h3>${n}</h3>${DT.modules.filter(x => c.includes(x.cat)).map(x => `<details><summary>${esc(x.name)}</summary><p>${esc(x.desc)}</p></details>`).join('')}</div>`).join('');
  });

  // ---------- perguntas ----------
  part('perguntas', () => {
    const items = $$('#faq details').map(d => ({ d, text: d.textContent, html: d.innerHTML }));
    const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    $('#procura').addEventListener('input', e => {
      const q = norm(e.target.value.trim());
      let n = 0;
      for (const it of items) {
        const hit = !q || norm(it.text).includes(q);
        it.d.innerHTML = it.html;
        it.d.hidden = !hit;
        it.d.open = !!q && hit;
        if (hit) n++;
        if (q && hit) {
          const w = document.createTreeWalker(it.d, NodeFilter.SHOW_TEXT), nodes = [];
          while (w.nextNode()) nodes.push(w.currentNode);
          for (const t of nodes) { const i = norm(t.data).indexOf(q); if (i >= 0 && norm(t.data).length === t.data.length) { const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + q.length); r.surroundContents(document.createElement('mark')); } }
        }
      }
      $('#procura-nota').textContent = q ? (n ? `${n} resposta${n === 1 ? '' : 's'}` : 'Nenhuma pergunta com essa palavra. Tenta outra.') : '';
    });
  });
})();
