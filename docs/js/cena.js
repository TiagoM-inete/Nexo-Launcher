/* Nexo — o palco do duelo: fundo e lutadores são renders 3D (img/duelo), as faíscas e as letras são desenhadas aqui. */
(function () {
  'use strict';
  const LEVEL = { HT5: '#b9bbc1', HT4: '#9fb4cc', HT3: '#e0a274', HT2: '#e4e7ee', HT1: '#f2cd5c' };
  const PPB = 150;                       // px por bloco nas folhas de frames
  const FUNDO = { w: 30, up: 14.6, h: 17 }; // o fundo, em blocos: largura, altura acima do chão e altura total
  const cache = new Map();
  const image = src => { if (!cache.has(src)) cache.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { cache.delete(src); no(new Error(src)); }; i.src = src; })); return cache.get(src); };
  const tinted = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,30,20,.46)'; g.fillRect(0, 0, c.width, c.height); return c; };
  const sheets = {};
  const sheet = async id => (sheets[id] = sheets[id] || await image(`img/duelo/${id}.webp`).then(img => ({ img, red: tinted(img), map: window.NEXO_FRAMES[id] })));
  const load = async level => { const [fundo] = await Promise.all([image('img/duelo/fundo.webp'), sheet('eu'), sheet(level)]); return fundo; };

  class Cena {
    constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.parts = []; this.texts = []; this.shake = 0; this.t = 0; this.w = this.h = 1; }

    resize(w, h) {
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.w = w; this.h = h;
      this.canvas.width = Math.round(w * this.dpr); this.canvas.height = Math.round(h * this.dpr);
      this.b = Math.max(Math.min(h / 9.6, w / 8.6), h / 16.8, w / 29);
      this.floor = h - 2.3 * this.b;
    }
    px(x, cam) { return this.w / 2 + (x - cam) * this.b; }
    py(y) { return this.floor - y * this.b; }
    limit(half) { return Math.max(0, Math.min(half + 2.4, FUNDO.w / 2) - this.w / this.b / 2); }

    begin() {
      const g = this.g; this.t++;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.w, this.h);
      if (this.shake > 0) { g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); this.shake -= 0.5; }
    }
    back(img, cam) { const b = this.b; this.g.drawImage(img, this.px(-FUNDO.w / 2, cam) - 4, this.floor - FUNDO.up * b - 4, FUNDO.w * b + 8, FUNDO.h * b + 8); }

    shadow(f, cam) {
      const g = this.g, k = Math.max(0.35, 1 - f.y * 0.4), x = this.px(f.x, cam);
      g.save(); g.translate(x, this.floor + 0.02 * this.b); g.scale(1, 0.2);
      const r = 0.62 * this.b * k, q = g.createRadialGradient(0, 0, 0, 0, 0, r);
      q.addColorStop(0, `rgba(20,8,24,${0.62 * k})`); q.addColorStop(1, 'rgba(20,8,24,0)');
      g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore();
    }

    fighter(f, cam, id, fall) {
      const s = sheets[id]; if (!s) return;
      const g = this.g, moving = Math.abs(f.vx) > 0.03, swing = f.swing < 6.5, step = ((Math.floor((f.walk / 2.3) * 8) % 8) + 8) % 8;
      const low = !f.ground ? 'lar' : moving ? `lw${f.vx * f.dir < 0 ? 7 - step : step}` : swing ? 'll' : 'lp';
      const top = fall ? 'ud' : swing ? `us${Math.min(4, Math.floor(f.swing / 1.3))}` : !f.ground ? 'uar' : moving ? (step < 4 ? 'uq0' : 'uq1') : 'up';
      const k = this.b / PPB, src = f.hurt < 5 || fall ? s.red : s.img;
      if (!fall) this.shadow(f, cam);
      g.save(); g.translate(this.px(f.x, cam), this.py(f.y)); g.scale(f.dir * k, k);
      if (fall) { g.globalAlpha = Math.max(0, 1 - Math.max(0, fall - 0.75) * 4); g.rotate(-Math.PI / 2 * Math.min(1, fall * 1.8) ** 2); }
      const put = (n, dy) => { const m = s.map[n]; if (m) g.drawImage(src, m[0], m[1], m[2], m[3], m[4], m[5] + dy, m[2], m[3]); };
      put(low, 0); put(top, f.ground && !moving && !swing ? Math.sin(this.t * 0.05 + f.x) * 1.5 : 0);
      if (swing && f.swing < 5) this.slash(f.swing / 5);
      g.restore();
    }

    /** O rasto do golpe, em px das folhas. */
    slash(k) {
      const g = this.g, x = 10, y = -205, R = 215, a1 = -1.75 + 2.5 * Math.min(1, k * 1.5), a0 = a1 - 1.25 * (1 - k * 0.5), n = 18;
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt';
      for (let i = 0; i < n; i++) {
        const p = i / n, a = a0 + (a1 - a0) * p, w = 46 * p * p;
        g.strokeStyle = `rgba(200,240,255,${(0.42 * p * p * (1 - k)).toFixed(3)})`; g.lineWidth = w;
        g.beginPath(); g.arc(x, y, R - w / 2, a, a + (a1 - a0) / n + 0.02); g.stroke();
      }
      g.restore();
    }

    burst(x, y, n, colors, v) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (0.3 + Math.random()) * 0.075; this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 0.03, g: 0.006, life: 16 + Math.random() * 20, c: colors[(Math.random() * colors.length) | 0], s: 0.035 + Math.random() * 0.06, r: Math.random() * 6 }); } }
    pop(x, y, text, color, big) { this.texts.push({ x, y, text, color, big, life: 44 }); if (this.texts.length > 5) this.texts.shift(); }

    front(cam) {
      const g = this.g, b = this.b;
      this.parts = this.parts.filter(p => p.life-- > 0);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const p of this.parts) {
        p.x += p.vx; p.y += p.vy; p.vy -= p.g; if (p.g && p.y < 0) { p.y = 0; p.vy *= -0.35; p.vx *= 0.6; }
        const q = p.s * b; g.globalAlpha = Math.min(1, p.life / 12); g.fillStyle = p.c;
        g.save(); g.translate(this.px(p.x, cam), this.py(p.y)); g.rotate(p.r + p.life * 0.05); g.fillRect(-q / 2, -q / 2, q, q); g.globalAlpha *= 0.22; g.fillRect(-q * 1.3, -q * 1.3, q * 2.6, q * 2.6); g.restore();
      }
      g.restore();
      this.texts = this.texts.filter(t => t.life-- > 0);
      for (const t of this.texts) { t.y += 0.014; this.text(t.text, this.px(t.x, cam), this.py(t.y), t.color, t.big ? 26 : 18, Math.min(1, t.life / 14)); }
    }

    /** Brasas soltas, por cima do render da abertura (em blocos, com a câmara parada). */
    embers() {
      if (this.parts.length < 46 && Math.random() < 0.35) this.parts.push({ x: (Math.random() - 0.5) * this.w / this.b, y: -2 + Math.random() * 7, vx: 0.006 + Math.random() * 0.012, vy: 0.006 + Math.random() * 0.012, g: 0, life: 90 + Math.random() * 110, c: Math.random() < 0.7 ? '#ff9a4a' : '#ffd08a', s: 0.02 + Math.random() * 0.03, r: 0 });
    }

    text(s, x, y, color, size, alpha, align) {
      const g = this.g; g.save(); g.globalAlpha = alpha === undefined ? 1 : alpha;
      g.font = `700 ${size}px "Instrument Sans", sans-serif`; g.textAlign = align || 'center'; g.textBaseline = 'middle';
      g.shadowColor = 'rgba(20,8,24,.75)'; g.shadowBlur = 8; g.shadowOffsetY = 1; g.fillStyle = color; g.fillText(s, x, y); g.restore();
    }
    label(f, cam, text, color, up) {
      const g = this.g, x = this.px(f.x, cam), y = this.py(f.y + 2.24) - (up || 0); g.font = '700 15px "Instrument Sans", sans-serif';
      const w = g.measureText(text).width + 16; g.fillStyle = 'rgba(16,10,22,.6)'; g.fillRect(x - w / 2, y - 12, w, 24); this.text(text, x, y + 1, color, 15);
    }
    /** Barra de vida; "lost" é a vida que acabou de sair e desce mais devagar. */
    life(x, y, w, name, color, hp, lost, right) {
      const g = this.g, bar = (v, c) => { const q = Math.max(0, w * v / 20); g.fillStyle = c; g.beginPath(); g.roundRect(right ? x + w - q : x, y, q, 12, 3); g.fill(); };
g.fillStyle = 'rgba(16,10,22,.7)'; g.beginPath(); g.roundRect(x - 10, y - 33, w + 20, 54, 8); g.fill();
      g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.roundRect(x, y, w, 12, 3); g.fill();
      bar(lost, 'rgba(255,255,255,.75)'); bar(hp, hp > 8 ? '#e5534b' : '#ff7a50');
      this.text(name, right ? x + w : x, y - 16, color, 17, 1, right ? 'right' : 'left');
      this.text(String(Math.ceil(hp)), right ? x : x + w, y - 16, '#fff', 15, 0.9, right ? 'left' : 'right');
    }
  }
  window.NexoCena = { Cena, LEVEL, load };
})();
