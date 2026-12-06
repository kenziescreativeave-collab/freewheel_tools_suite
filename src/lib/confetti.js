import { randomFloat } from './random.js';

const COLORS = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff99c8', '#00f5d4', '#fee440'];

/**
 * Full-screen confetti burst. Creates a temporary fixed canvas, animates it,
 * then removes itself. Safe to call repeatedly.
 */
export function fireConfetti({ count = 180, duration = 2600 } = {}) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '9999',
  });
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const particles = Array.from({ length: count }, () => ({
    x: canvas.width / 2 + (randomFloat() - 0.5) * 120,
    y: canvas.height / 2,
    vx: (randomFloat() - 0.5) * 18,
    vy: -(randomFloat() * 16 + 6),
    size: randomFloat() * 8 + 5,
    rot: randomFloat() * Math.PI,
    vr: (randomFloat() - 0.5) * 0.3,
    color: COLORS[Math.floor(randomFloat() * COLORS.length)],
  }));

  const start = performance.now();
  const frame = (now) => {
    const elapsed = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((p) => {
      p.vy += 0.35;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - elapsed / duration);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    });
    if (elapsed < duration) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  };
  requestAnimationFrame(frame);
}
