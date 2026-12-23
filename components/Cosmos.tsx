'use client';
import { useEffect, useRef } from 'react';

/** The Milky Way behind every page: painted once, then only moved, so it costs nothing while you read.
 *  It is drawn white on black; the light theme inverts it. */
export default function Cosmos() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!, g = el.getContext('2d')!;
    let last = '';
    const paint = () => {
      const w = Math.ceil(innerWidth * 1.08), h = Math.ceil(Math.max(innerHeight, screen.height * 0.6) * 1.08), size = `${w}x${Math.round(h / 120)}`;
      if (size === last) return; // a phone's address bar sliding away should not repaint the sky
      last = size;
      const d = Math.min(2, devicePixelRatio || 1); el.width = w * d; el.height = h * d; el.style.width = w + 'px'; el.style.height = h + 'px'; g.scale(d, d);
      let seed = 27; const r = () => (seed = (seed * 48271) % 2147483647) / 2147483647, bell = () => (r() + r() + r() + r() - 2) / 2;
      const tilt = -0.52, L = Math.hypot(w, h), band = (t: number, off: number): [number, number] => [w * 0.56 + Math.cos(tilt) * t - Math.sin(tilt) * off, h * 0.5 + Math.sin(tilt) * t + Math.cos(tilt) * off];
      // Glow of distant stars, with dark dust lanes over it
      const cloud = (n: number, spread: number, big: number, colors: string[]) => { for (let i = 0; i < n; i++) { const [x, y] = band((r() - 0.5) * L * 1.2, bell() * spread), s = big * (0.4 + r()); const c = g.createRadialGradient(x, y, 0, x, y, s); c.addColorStop(0, colors[Math.floor(r() * colors.length)]); c.addColorStop(1, colors[0].replace(/[\d.]+\)$/, '0)')); g.fillStyle = c; g.fillRect(x - s, y - s, s * 2, s * 2); } };
      cloud(46, h * 0.34, h * 0.3, ['rgba(255,255,255,.05)', 'rgba(255,255,255,.035)', 'rgba(255,255,255,.025)']);
      cloud(30, h * 0.12, h * 0.13, ['rgba(0,0,0,.34)', 'rgba(0,0,0,.22)']);
      const tint = ['#fff', '#e4e4e4', '#c8c8c8'];
      const star = (x: number, y: number, s: number, a: number) => { g.globalAlpha = a; g.fillStyle = tint[Math.floor(r() * tint.length)]; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); };
      const area = (w * h) / 1e6;
      for (let i = 0; i < 2600 * area; i++) { const [x, y] = band((r() - 0.5) * L * 1.2, bell() * h * 0.5); star(x, y, 0.25 + r() * 0.4, 0.12 + r() * 0.35); }
      for (let i = 0; i < 260 * area; i++) { const x = r() * w, margin = Math.abs(x / w - 0.5) > 0.44 ? 1 : 0.4; star(x, r() * h, 0.3 + r() ** 5 * 1.3 * margin, (0.3 + r() * 0.55) * (0.5 + margin / 2)); } // bright stars keep to the edges, where they cannot be read as punctuation
      g.globalAlpha = 1;
    };
    paint(); addEventListener('resize', paint);
    return () => removeEventListener('resize', paint);
  }, []);
  return <div className="cosmos" aria-hidden="true"><canvas ref={ref} /></div>;
}
