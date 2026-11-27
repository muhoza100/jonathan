import React, { useEffect, useRef, useState } from 'react';
import { recordGameRun } from '../services/db';
import { GameScore } from '../types';

export function GameSection({
  uid,
  displayName,
  isActive,
  myScore,
  topScores,
}: {
  uid: string;
  displayName: string;
  isActive: boolean;
  myScore: GameScore | null;
  topScores: GameScore[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hpRef = useRef<HTMLDivElement | null>(null);
  const rgRef = useRef<HTMLDivElement | null>(null);
  const rlRef = useRef<HTMLSpanElement | null>(null);
  const wvRef = useRef<HTMLElement | null>(null);
  const scRef = useRef<HTMLDivElement | null>(null);

  const [overlayOpen, setOverlayOpen] = useState(true);
  const [overlayTitle, setOverlayTitle] = useState('FROST & FURY');
  const [overlayDesc, setOverlayDesc] = useState(
    'Cleave the Draugr with your frost axe, hurl it across the arena and recall it through your enemies. Raise your shield just before a strike lands to parry.'
  );
  const [overlayBtn, setOverlayBtn] = useState('ENTER THE ARENA');

  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;

  const uidRef = useRef(uid);
  uidRef.current = uid;
  const nameRef = useRef(displayName);
  nameRef.current = displayName;

  const startFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const cx = cv.getContext('2d');
    if (!cx) return;

    const W = 960;
    const H = 560;
    const K: Record<string, number> = {};
    const M = { x: 480, y: 280 };

    let run = false;
    let wave = 1;
    let slain = 0;
    let shake = 0;
    let stop = 0;
    let en: Array<{
      x: number;
      y: number;
      r: number;
      hp: number;
      mh: number;
      sp: number;
      ogre: boolean;
      w: number;
      st: number;
      fr: number;
      ac: number;
      hc: number;
    }> = [];
    let pa: Array<{ x: number; y: number; vx: number; vy: number; l: number; c: string }> = [];
    let ft: Array<{ x: number; y: number; t: string | number; c: string; l: number }> = [];

    const pl = {
      x: 480,
      y: 300,
      r: 18,
      sp: 3.6,
      hp: 100,
      rage: 0,
      ra: false,
      f: 0,
      at: 0,
      ac: 0,
      bl: false,
      bs: 0,
      dt: 0,
      dc: 0,
      dvx: 0,
      dvy: 0,
      ax: true,
    };

    const ax = { x: 0, y: 0, vx: 0, vy: 0, st: 'held', rot: 0, t: 0 };

    const nA = (a: number) => {
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      return a;
    };

    const sp = (x: number, y: number, c: string, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28;
        const v = 1 + Math.random() * 4;
        pa.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 25 + Math.random() * 15, c });
      }
    };

    const tx = (x: number, y: number, t: string | number, c: string) => {
      ft.push({ x, y, t, c, l: 50 });
    };

    function hud() {
      if (hpRef.current) hpRef.current.style.width = Math.max(0, pl.hp) + '%';
      if (rgRef.current) rgRef.current.style.width = pl.rage + '%';
      if (rlRef.current)
        rlRef.current.textContent = pl.ra
          ? 'SPARTAN RAGE!'
          : pl.rage >= 100
            ? 'RAGE READY [R]'
            : 'RAGE [R]';
      if (scRef.current) scRef.current.textContent = 'SLAIN: ' + slain;
    }

    function spawn() {
      if (wvRef.current) wvRef.current.textContent = 'WAVE ' + wave;
      const n = 3 + wave * 2;
      for (let i = 0; i < n; i++) {
        const s = Math.floor(Math.random() * 4);
        const r = Math.random();
        const x = s === 1 ? 980 : s === 3 ? -20 : r * W;
        const y = s === 0 ? -20 : s === 2 ? 580 : r * H;
        const og = wave >= 2 && i === n - 1;
        const h = og ? 140 + wave * 20 : 40 + wave * 8;
        en.push({
          x,
          y,
          r: og ? 28 : 16,
          hp: h,
          mh: h,
          sp: og ? 1.4 : 2.1 + Math.random() * 0.5,
          ogre: og,
          w: 0,
          st: 0,
          fr: 0,
          ac: 60,
          hc: 0,
        });
      }
    }

    function hit(e: (typeof en)[number], a: number, c: string, fr?: boolean) {
      if (e.hp <= 0) return;
      e.hp -= a;
      sp(e.x, e.y, c, 6);
      tx(e.x, e.y - e.r, Math.round(a), c);
      stop = 3;
      if (!pl.ra) pl.rage = Math.min(100, pl.rage + 6);
      if (fr) e.fr = 90;
      if (e.hp <= 0) {
        slain++;
        sp(e.x, e.y, '#cbd5e0', 14);
      }
    }

    function melee() {
      if (pl.ac > 0 || pl.dt > 0) return;
      pl.bl = false;
      pl.at = 14;
      pl.ac = pl.ra ? 14 : 22;
      const rg = pl.ax ? 78 : 54;
      const d = pl.ra ? 45 : pl.ax ? 28 : 14;
      en.forEach((e) => {
        const dx = e.x - pl.x;
        const dy = e.y - pl.y;
        const a = Math.atan2(dy, dx);
        if (Math.hypot(dx, dy) <= rg + e.r && Math.abs(nA(a - pl.f)) < 1.25) {
          hit(e, d, pl.ax ? '#63b3ed' : '#ed8936', pl.ax);
          e.x += Math.cos(a) * 18;
          e.y += Math.sin(a) * 18;
        }
      });
    }

    function throwAxe() {
      if (pl.dt > 0) return;
      if (pl.ax) {
        pl.ax = false;
        Object.assign(ax, {
          st: 'flying',
          x: pl.x,
          y: pl.y,
          vx: Math.cos(pl.f) * 13,
          vy: Math.sin(pl.f) * 13,
          t: 26,
        });
        sp(pl.x, pl.y, '#63b3ed', 8);
      } else if (ax.st === 'embedded' || ax.st === 'flying') {
        ax.st = 'returning';
        sp(ax.x, ax.y, '#90cdf4', 10);
      }
    }

    function dodge() {
      if (pl.dc > 0 || pl.dt > 0) return;
      pl.dt = 12;
      pl.dc = 38;
      pl.bl = false;
      const mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
      const my = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
      const a = mx || my ? Math.atan2(my, mx) : pl.f;
      pl.dvx = Math.cos(a) * 9.5;
      pl.dvy = Math.sin(a) * 9.5;
    }

    function rage() {
      if (pl.rage < 100 || pl.ra) return;
      pl.ra = true;
      shake = 18;
      sp(pl.x, pl.y, '#f56565', 30);
      tx(pl.x, pl.y - 30, 'SPARTAN RAGE!', '#f56565');
      en.forEach((e) => {
        if (Math.hypot(e.x - pl.x, e.y - pl.y) < 150) {
          const a = Math.atan2(e.y - pl.y, e.x - pl.x);
          e.x += Math.cos(a) * 60;
          e.y += Math.sin(a) * 60;
          e.st = 90;
        }
      });
    }

    function strike(e: (typeof en)[number], nx: number, ny: number, d: number) {
      e.ac = e.ogre ? 80 : 55;
      if (d > e.r + pl.r + 22 || pl.dt > 0) return;
      const dm = e.ogre ? 22 : 9;
      if (pl.bl && Math.abs(nA(Math.atan2(-ny, -nx) - pl.f)) < 1.1) {
        if (performance.now() - pl.bs < 260) {
          e.st = 90;
          hit(e, 20, '#fff');
          tx(pl.x, pl.y - 30, 'PARRY!', '#6fe3e0');
          pl.rage = Math.min(100, pl.rage + 15);
          sp(pl.x, pl.y, '#6fe3e0', 14);
          stop = 6;
        } else {
          pl.hp -= dm * 0.25;
          tx(pl.x, pl.y - 26, 'Blocked', '#a0aec0');
        }
        return;
      }
      pl.hp -= dm;
      shake = 10;
      sp(pl.x, pl.y, '#f56565', 8);
      tx(pl.x, pl.y - 26, '-' + dm, '#f56565');
      if (pl.hp <= 0) {
        run = false;
        setOverlayTitle('YOU HAVE FALLEN');
        setOverlayDesc(`Slain: ${slain} · Reached wave ${wave}`);
        setOverlayBtn('RISE AGAIN');
        setOverlayOpen(true);
        recordGameRun(uidRef.current, nameRef.current, wave, slain, true).catch(() => {});
      }
    }

    function update() {
      if (stop > 0) {
        stop--;
        return;
      }
      pl.f = Math.atan2(M.y - pl.y, M.x - pl.x);
      if (pl.at > 0) pl.at--;
      if (pl.ac > 0) pl.ac--;
      if (pl.dc > 0) pl.dc--;
      if (pl.dt > 0) {
        pl.x += pl.dvx;
        pl.y += pl.dvy;
        pl.dt--;
      } else {
        const mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0);
        const my = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0);
        if (mx || my) {
          const l = Math.hypot(mx, my);
          const v = pl.sp * (pl.bl ? 0.45 : 1) * (pl.ra ? 1.25 : 1);
          pl.x += (mx / l) * v;
          pl.y += (my / l) * v;
        }
      }
      pl.x = Math.max(20, Math.min(W - 20, pl.x));
      pl.y = Math.max(20, Math.min(H - 20, pl.y));
      if (pl.ra) {
        pl.rage -= 100 / 480;
        if (pl.rage <= 0) {
          pl.rage = 0;
          pl.ra = false;
        }
      }
      if (ax.st === 'flying' || ax.st === 'returning') {
        if (ax.st === 'returning') {
          const a = Math.atan2(pl.y - ax.y, pl.x - ax.x);
          ax.vx = Math.cos(a) * 18;
          ax.vy = Math.sin(a) * 18;
        }
        ax.x += ax.vx;
        ax.y += ax.vy;
        ax.rot += 0.6;
        en.forEach((e) => {
          if (e.hc <= 0 && Math.hypot(e.x - ax.x, e.y - ax.y) < e.r + 16) {
            e.hc = 12;
            hit(e, ax.st === 'returning' ? 22 : 26, '#9fe8ff', true);
          }
        });
        if (ax.st === 'flying' && (--ax.t <= 0 || ax.x < 0 || ax.x > W || ax.y < 0 || ax.y > H)) {
          ax.st = 'embedded';
          ax.vx = 0;
          ax.vy = 0;
          ax.x = Math.max(0, Math.min(W, ax.x));
          ax.y = Math.max(0, Math.min(H, ax.y));
        }
        if (ax.st === 'returning' && Math.hypot(pl.x - ax.x, pl.y - ax.y) < 24) {
          ax.st = 'held';
          pl.ax = true;
          sp(pl.x, pl.y, '#9fe8ff', 10);
        }
      }
      en.forEach((e) => {
        if (e.hc > 0) e.hc--;
        if (e.fr > 0) e.fr--;
        if (e.st > 0) {
          e.st--;
          return;
        }
        const dx = pl.x - e.x;
        const dy = pl.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        if (e.w > 0) {
          if (--e.w === 0) strike(e, dx / d, dy / d, d);
          return;
        }
        if (d > e.r + pl.r + 6) {
          const v = e.sp * (e.fr > 0 ? 0.5 : 1);
          e.x += (dx / d) * v;
          e.y += (dy / d) * v;
        } else if (--e.ac <= 0) {
          e.w = e.ogre ? 34 : 20;
        }
      });
      en = en.filter((e) => e.hp > 0);
      if (run && !en.length) {
        wave++;
        pl.hp = Math.min(100, pl.hp + 15);
        tx(480, 200, 'WAVE ' + wave, '#6fe3e0');
        spawn();
        recordGameRun(uidRef.current, nameRef.current, wave, slain, false).catch(() => {});
      }
      pa.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.l--;
      });
      pa = pa.filter((p) => p.l > 0);
      ft.forEach((t) => {
        t.y -= 0.6;
        t.l--;
      });
      ft = ft.filter((t) => t.l > 0);
      hud();
    }

    const C = (x: number, y: number, r: number, f: string) => {
      if (!cx) return;
      cx.fillStyle = f;
      cx.beginPath();
      cx.arc(x, y, r, 0, 6.28);
      cx.fill();
    };

    const blade = (x0: number, x1: number, hw: number) => {
      if (!cx) return;
      cx.fillStyle = '#9fe8ff';
      cx.fillRect(x0, -3, x1 - x0, 6);
      cx.beginPath();
      cx.moveTo(x1 - 12, -hw);
      cx.lineTo(x1 + 4, 0);
      cx.lineTo(x1 - 12, hw);
      cx.fill();
    };

    function draw() {
      if (!cx) return;
      cx.save();
      if (shake > 0.5) {
        cx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        shake *= 0.85;
      } else {
        shake = 0;
      }
      const g = cx.createRadialGradient(480, 280, 40, 480, 280, 560);
      g.addColorStop(0, '#1a2547');
      g.addColorStop(1, '#080c1c');
      cx.fillStyle = g;
      cx.fillRect(-20, -20, 1000, 600);
      cx.strokeStyle = 'rgba(120,180,255,.07)';
      cx.lineWidth = 1;
      for (let x = 0; x <= W; x += 48) {
        cx.beginPath();
        cx.moveTo(x, 0);
        cx.lineTo(x, H);
        cx.stroke();
      }
      for (let y = 0; y <= H; y += 48) {
        cx.beginPath();
        cx.moveTo(0, y);
        cx.lineTo(W, y);
        cx.stroke();
      }
      cx.strokeStyle = 'rgba(111,227,224,.2)';
      cx.lineWidth = 3;
      cx.beginPath();
      cx.arc(480, 280, 170, 0, 6.28);
      cx.stroke();

      en.forEach((e) => {
        C(e.x, e.y, e.r, e.ogre ? '#6b4f3a' : e.fr > 0 ? '#a8d8f0' : '#8aa0b8');
        C(e.x - e.r * 0.3, e.y - e.r * 0.2, 2.5, '#f56565');
        C(e.x + e.r * 0.3, e.y - e.r * 0.2, 2.5, '#f56565');
        if (e.w > 0) {
          cx.strokeStyle = '#f56565';
          cx.lineWidth = 2;
          cx.beginPath();
          cx.arc(e.x, e.y, e.r + 6 + (e.w % 6), 0, 6.28);
          cx.stroke();
        }
        if (e.st > 0) {
          cx.fillStyle = '#fbd38d';
          cx.fillRect(e.x - 6, e.y - e.r - 14, 12, 3);
        }
        cx.fillStyle = '#000a';
        cx.fillRect(e.x - e.r, e.y - e.r - 8, e.r * 2, 4);
        cx.fillStyle = '#f56565';
        cx.fillRect(e.x - e.r, e.y - e.r - 8, e.r * 2 * Math.max(0, e.hp / e.mh), 4);
      });

      if (ax.st !== 'held') {
        cx.save();
        cx.translate(ax.x, ax.y);
        cx.rotate(ax.rot);
        blade(-14, 16, 14);
        cx.restore();
      }

      cx.save();
      cx.translate(pl.x, pl.y);
      cx.rotate(pl.f);
      if (pl.ra) {
        cx.shadowColor = '#f56565';
        cx.shadowBlur = 25;
      }
      C(0, 0, pl.r, pl.dt > 0 ? 'rgba(255,255,255,.5)' : '#e2e8f0');
      C(6, 0, 5, '#4a5568');
      if (pl.ax) {
        cx.save();
        cx.rotate(pl.at > 0 ? (pl.at / 14 - 0.5) * 2.4 : 0);
        blade(10, 54, 16);
        cx.restore();
      }
      if (pl.bl) {
        cx.strokeStyle = '#6fe3e0';
        cx.lineWidth = 6;
        cx.beginPath();
        cx.arc(0, 0, pl.r + 10, -1, 1);
        cx.stroke();
      }
      cx.restore();

      pa.forEach((p) => {
        cx.globalAlpha = Math.min(1, p.l / 20);
        C(p.x, p.y, 2.5, p.c);
      });
      cx.globalAlpha = 1;
      cx.font = 'bold 14px sans-serif';
      cx.textAlign = 'center';
      ft.forEach((t) => {
        cx.globalAlpha = Math.min(1, t.l / 20);
        cx.fillStyle = t.c;
        cx.fillText(String(t.t), t.x, t.y);
      });
      cx.globalAlpha = 1;
      cx.restore();
    }

    let rafId = 0;
    const scheduleLoop = () => {
      if (rafId || !isActiveRef.current || !run) return;
      rafId = requestAnimationFrame(loop);
    };

    const loop = () => {
      rafId = 0;
      if (!isActiveRef.current || !run) return;
      update();
      draw();
      if (isActiveRef.current && run) {
        rafId = requestAnimationFrame(loop);
      }
    };

    startFnRef.current = () => {
      setOverlayOpen(false);
      Object.assign(pl, {
        x: 480,
        y: 300,
        hp: 100,
        rage: 0,
        ra: false,
        ax: true,
        bl: false,
        dt: 0,
        at: 0,
        ac: 0,
      });
      ax.st = 'held';
      wave = 1;
      slain = 0;
      en = [];
      pa = [];
      ft = [];
      spawn();
      run = true;
      hud();
      draw();
      scheduleLoop();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isActiveRef.current) return;
      if (/^(Space|Arrow)/.test(e.code)) e.preventDefault();
      K[e.code] = 1;
      if (!run) return;
      if (e.code === 'KeyJ') melee();
      if (e.code === 'KeyK') throwAxe();
      if (e.code === 'Space') dodge();
      if (e.code === 'KeyR') rage();
      if (e.code.startsWith('Shift') && !pl.bl) {
        pl.bl = true;
        pl.bs = performance.now();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      K[e.code] = 0;
      if (e.code.startsWith('Shift')) pl.bl = false;
    };

    const onBlur = () => {
      for (const k in K) K[k] = 0;
      pl.bl = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect();
      M.x = ((e.clientX - r.left) * W) / r.width;
      M.y = ((e.clientY - r.top) * H) / r.height;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!run) return;
      if (e.button === 0) melee();
      if (e.button === 2) throwAxe();
    };

    const onCtxMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    cv.addEventListener('mousemove', onMouseMove);
    cv.addEventListener('mousedown', onMouseDown);
    cv.addEventListener('contextmenu', onCtxMenu);

    draw();

    const onResumeCheck = () => {
      if (isActiveRef.current && run) scheduleLoop();
    };
    window.addEventListener('avo-game-active', onResumeCheck);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('avo-game-active', onResumeCheck);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      cv.removeEventListener('mousemove', onMouseMove);
      cv.removeEventListener('mousedown', onMouseDown);
      cv.removeEventListener('contextmenu', onCtxMenu);
    };
  }, []);

  useEffect(() => {
    if (isActive) {
      window.dispatchEvent(new Event('avo-game-active'));
    }
  }, [isActive]);

  return (
    <section className="app" id="appG">
      <div className="sh">
        <h2>Game</h2>
        <span className="sub">
          Ragnarök: Frost &amp; Fury
          {myScore && myScore.bestSlain > 0
            ? ` · Best: Wave ${myScore.bestWave} (${myScore.bestSlain} slain)`
            : ''}
        </span>
      </div>
      <div className="scroll">
        <div id="gw">
          <canvas ref={canvasRef} id="arena" width={960} height={560} />
          <div className="ghud">
            <div>
              <div className="gb">
                <div className="gbf" ref={hpRef} id="gHp" />
                <span>VITALITY</span>
              </div>
              <div className="gb">
                <div
                  className="gbf"
                  ref={rgRef}
                  id="gRg"
                  style={{ background: 'linear-gradient(90deg,#c53030,#ed8936)', width: 0 }}
                />
                <span ref={rlRef} id="gRl">
                  RAGE [R]
                </span>
              </div>
            </div>
            <div className="gw">
              <b ref={wvRef} id="gWv">
                WAVE 1
              </b>
              <div ref={scRef} id="gSc">
                SLAIN: 0
              </div>
            </div>
          </div>
          {overlayOpen && (
            <div id="gOv">
              <h1 id="gT">{overlayTitle}</h1>
              <p id="gD">{overlayDesc}</p>
              {topScores.length > 0 && topScores.some((s) => s.bestSlain > 0) && (
                <p style={{ fontSize: 12, color: '#6fe3e0' }}>
                  Top Warriors:{' '}
                  {topScores
                    .filter((s) => s.bestSlain > 0)
                    .slice(0, 3)
                    .map((s, i) => `#${i + 1} ${s.username} (${s.bestSlain} slain, W${s.bestWave})`)
                    .join(' · ')}
                </p>
              )}
              <button
                type="button"
                className="send"
                id="gBtn"
                onClick={() => startFnRef.current?.()}
                style={{ padding: '12px 30px' }}
              >
                {overlayBtn}
              </button>
            </div>
          )}
        </div>
        <div className="gkeys">
          <b>WASD</b> move · <b>J</b> / click cleave · <b>K</b> / right-click throw and recall axe ·{' '}
          <b>Shift</b> shield (parry just before impact) · <b>Space</b> roll · <b>R</b> rage.
          Needs a keyboard and mouse.
        </div>
      </div>
    </section>
  );
}
