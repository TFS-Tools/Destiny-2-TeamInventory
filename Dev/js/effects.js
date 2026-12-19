/*********************************************************************************/
/* Background effects: small glowing pixels on one canvas                         */
/*********************************************************************************/
//
// The same engine draws the full-screen background and the small previews in
// the settings menu. Each effect has init(field) and frame(field, dt, ctx).
// Counts scale with the canvas area, so a preview shows the same look.

export const EFFECT_NAMES = ['none', 'rise', 'snow', 'rain', 'stars', 'fire', 'cyber', 'matrix', 'fireflies', 'void'];

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Glow sprites: one small radial gradient per colour, drawn scaled.
const sprites = new Map();
function glow(color) {
	let sprite = sprites.get(color);
	if (!sprite) {
		sprite = document.createElement('canvas');
		sprite.width = sprite.height = 32;
		const g = sprite.getContext('2d');
		const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
		gradient.addColorStop(0, color);
		gradient.addColorStop(0.25, color);
		gradient.addColorStop(1, 'rgba(0,0,0,0)');
		g.fillStyle = gradient;
		g.fillRect(0, 0, 32, 32);
		sprites.set(color, sprite);
	}
	return sprite;
}

// One pixel: a soft glow plus a sharp core.
function dot(ctx, x, y, size, color, alpha, glowSize = size * 4) {
	if (alpha <= 0.01) return;
	ctx.globalAlpha = Math.min(1, alpha) * 0.55;
	ctx.drawImage(glow(color), x - glowSize / 2, y - glowSize / 2, glowSize, glowSize);
	ctx.globalAlpha = Math.min(1, alpha);
	ctx.fillStyle = color;
	ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

/*********************************************************************************/
/* The effects                                                                    */
/*********************************************************************************/

const EFFECTS = {
	none: null,

	// 2: like the loading screen: white pixels float up slowly and fade
	rise: {
		init(f) {
			f.items = Array.from({ length: f.count(70, 22) }, () => this.spawn(f, true));
		},
		spawn(f, anywhere) {
			// preview: shorter trip and smaller pixels, so the small canvas shows the same look
			const duration = rand(18, 30) * (f.preview ? 0.18 : 1);
			return { x: rand(0, f.w), y: anywhere ? rand(0, f.h) : f.h + 5, vy: (f.h * 1.1) / duration, size: rand(1.5, 2.5) * (f.preview ? 0.75 : 1) };
		},
		frame(f, dt, ctx) {
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				p.y -= p.vy * dt;
				if (p.y < -10) { f.items[i] = this.spawn(f, false); continue; }
				const life = 1 - p.y / f.h; // 0 at the bottom, 1 at the top
				const alpha = life < 0.05 ? life * 20 : 1 - life * 0.85;
				dot(ctx, p.x, p.y, p.size * (1 - life * 0.3), '#ffffff', alpha * 0.9);
			}
		}
	},

	// 3: rain with wind; direction and strength change every minute
	rain: {
		init(f) {
			f.state = { wind: 0.25, target: 0.25, next: f.preview ? 6 : 60 };
			f.items = Array.from({ length: f.count(160, 25) }, () => this.spawn(f, true));
		},
		spawn(f, anywhere) {
			return { x: rand(-f.w * 0.2, f.w * 1.2), y: anywhere ? rand(-f.h, f.h) : rand(-40, -5), vy: rand(140, 240) * f.scale, len: rand(4, 9) * f.scale };
		},
		frame(f, dt, ctx) {
			const s = f.state;
			s.next -= dt;
			if (s.next <= 0) {
				s.target = rand(-0.45, 0.55); // left or right, light or strong
				s.next = f.preview ? 6 : 60;
			}
			s.wind += (s.target - s.wind) * Math.min(1, dt * 0.4); // smooth change
			ctx.strokeStyle = '#cfe3ff';
			ctx.lineWidth = Math.max(1, 1.4 * f.scale);
			ctx.lineCap = 'round';
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				const vx = p.vy * s.wind;
				p.x += vx * dt;
				p.y += p.vy * dt;
				if (p.x < -20) p.x += f.w + 40;
				if (p.x > f.w + 20) p.x -= f.w + 40;
				if (p.y > f.h + 10) { f.items[i] = this.spawn(f, false); continue; }
				const k = p.len / p.vy;
				ctx.globalAlpha = 0.5;
				ctx.beginPath();
				ctx.moveTo(p.x - vx * k, p.y - p.len);
				ctx.lineTo(p.x, p.y);
				ctx.stroke();
				ctx.globalAlpha = 0.8;
				ctx.fillStyle = '#ffffff';
				ctx.fillRect(p.x - 0.75, p.y - 0.75, 1.5, 1.5);
			}
		}
	},

	// 4: golden pixels rise a little and twinkle; some shoot up and burst
	//    like a firework (very transparent sparks)
	stars: {
		colors: ['#ffd76a', '#ffcc33', '#fff2b0', '#ffb300'],
		init(f) {
			f.state = { sparks: [] };
			f.items = Array.from({ length: f.count(60, 10) }, () => this.spawn(f, true));
		},
		spawn(f, anywhere) {
			const top = f.h * rand(0.45, 0.8); // slow stars stop and fade here
			return {
				x: rand(0, f.w), y: anywhere ? rand(top, f.h) : f.h + 5, top,
				vy: rand(8, 24) * f.scale, size: rand(1.2, 2.4), color: pick(this.colors),
				phase: rand(0, 6.28), speed: rand(1.5, 4), shoot: false, burstY: 0, trail: []
			};
		},
		burst(f, p) {
			const n = Math.round(rand(18, 30));
			const power = rand(60, 120) * f.scale;
			for (let k = 0; k < n; k++) {
				const a = (k / n) * Math.PI * 2 + rand(-0.15, 0.15);
				const v = power * rand(0.6, 1);
				f.state.sparks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.9, 1.6), age: 0, color: p.color });
			}
		},
		frame(f, dt, ctx) {
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				if (!p.shoot && Math.random() < dt * 0.03) {
					p.shoot = true;
					p.vy = rand(350, 700) * f.scale;
					p.burstY = f.h * rand(0.5, 0.72); // pops low on the screen
				}
				if (p.shoot) { p.trail.push(p.y); if (p.trail.length > 10) p.trail.shift(); }
				p.y -= p.vy * dt;
				if (p.shoot && p.y <= p.burstY) { this.burst(f, p); f.items[i] = this.spawn(f, false); continue; }
				if (!p.shoot && p.y <= p.top) { f.items[i] = this.spawn(f, false); continue; }
				let alpha;
				if (p.shoot) {
					alpha = 1;
					if (p.trail.length > 1) {
						ctx.strokeStyle = p.color;
						ctx.lineWidth = p.size * 0.8;
						for (let t = 1; t < p.trail.length; t++) {
							ctx.globalAlpha = (t / p.trail.length) * 0.5;
							ctx.beginPath();
							ctx.moveTo(p.x, p.trail[t - 1]);
							ctx.lineTo(p.x, p.trail[t]);
							ctx.stroke();
						}
					}
				} else {
					const left = (p.y - p.top) / (f.h - p.top); // 1 at the bottom, 0 at the top
					alpha = (0.55 + 0.45 * Math.sin(f.clock * p.speed + p.phase)) * Math.min(1, left * 3);
				}
				dot(ctx, p.x, p.y, p.size, p.color, alpha, p.shoot ? p.size * 7 : p.size * 4);
			}
			// firework sparks: slow down, fall a little, fade; very transparent
			const sparks = f.state.sparks;
			for (let k = sparks.length - 1; k >= 0; k--) {
				const sp = sparks[k];
				sp.age += dt;
				if (sp.age >= sp.life) { sparks.splice(k, 1); continue; }
				sp.vx *= 1 - dt * 1.8;
				sp.vy = sp.vy * (1 - dt * 1.8) + 40 * f.scale * dt;
				sp.x += sp.vx * dt;
				sp.y += sp.vy * dt;
				dot(ctx, sp.x, sp.y, 1.6, sp.color, (1 - sp.age / sp.life) * 0.35, 7);
			}
		}
	},

	// 5: fire: one continuous wall of thick pixels along the bottom; the height
	//    of the wall waves slowly; white-yellow core, orange, red, then dark
	fire: {
		init(f) {
			f.state = { seeds: [rand(0, 100), rand(0, 100), rand(0, 100)] };
			f.items = Array.from({ length: f.count(1100, 140, true) }, () => this.spawn(f, true));
		},
		height(f, x) { // 0.55 .. 1.25: waves that move along the wall
			const [a, b, c] = f.state.seeds;
			const u = x / Math.max(1, f.w) * 6.28;
			return 0.9 + 0.18 * Math.sin(u * 1.3 + f.clock * 0.7 + a) + 0.12 * Math.sin(u * 3.1 - f.clock * 1.1 + b)
				+ 0.05 * Math.sin(u * 7.7 + f.clock * 2.3 + c);
		},
		spawn(f, anywhere) {
			const x = rand(-10, f.w + 10);
			const power = this.height(f, x);
			const life = rand(0.5, 1.3) * power;
			return {
				x, y: f.h + rand(0, 8), vy: rand(60, 150) * f.scale * power,
				life, age: anywhere ? rand(0, life) : 0,
				seed: rand(0, 100), size: rand(2.5, 5) * Math.max(0.6, f.scale) * (f.preview ? 0.6 : 1)
			};
		},
		color(t) {
			if (t < 0.12) return '#fff6d0';
			if (t < 0.3) return '#ffd84a';
			if (t < 0.5) return '#ff9a1f';
			if (t < 0.7) return '#ff5a14';
			if (t < 0.88) return '#c8260e';
			return '#5a1206';
		},
		frame(f, dt, ctx) {
			// warm glow along the bottom edge
			const glowHeight = f.h * 0.22;
			const g = ctx.createLinearGradient(0, f.h, 0, f.h - glowHeight);
			g.addColorStop(0, 'rgba(255,110,20,0.3)');
			g.addColorStop(1, 'rgba(255,60,0,0)');
			ctx.globalAlpha = 1;
			ctx.fillStyle = g;
			ctx.fillRect(0, f.h - glowHeight, f.w, glowHeight);

			ctx.globalCompositeOperation = 'lighter';
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				p.age += dt;
				if (p.age >= p.life) { f.items[i] = this.spawn(f, false); continue; }
				const t = p.age / p.life;
				const y = p.y - p.vy * p.age * (1 + t * 0.8);
				const x = p.x + Math.sin(f.clock * 4 + p.seed) * 6 * t * f.scale + Math.sin(p.seed + p.age * 9) * 2;
				const alpha = t < 0.1 ? t * 10 * 0.8 : (1 - t) * 0.8;
				dot(ctx, x, y, p.size * (1 - t * 0.55), this.color(t), alpha, p.size * 4.5);
			}
			ctx.globalCompositeOperation = 'source-over';
		}
	},

	// 6: cyberpunk: neon pixels run along a circuit grid, with glitch bands
	cyber: {
		colors: ['#00f0ff', '#00f0ff', '#ff2bd6', '#ff2bd6', '#f5ff3b'],
		init(f) {
			f.state = { grid: f.preview ? 6 : 16, glitch: 0, glitchY: 0, nextGlitch: rand(1, 3) };
			f.items = Array.from({ length: f.count(45, 6) }, () => this.spawn(f));
		},
		spawn(f) {
			const g = f.state.grid;
			const horizontal = Math.random() < 0.5;
			return {
				x: Math.round(rand(0, f.w) / g) * g, y: Math.round(rand(0, f.h) / g) * g,
				dx: horizontal ? pick([-1, 1]) : 0, dy: horizontal ? 0 : pick([-1, 1]),
				speed: rand(90, 220) * f.scale, color: pick(this.colors), trail: [], dist: 0
			};
		},
		frame(f, dt, ctx) {
			const s = f.state;
			const g = s.grid;
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				const step = p.speed * dt;
				p.x += p.dx * step;
				p.y += p.dy * step;
				p.dist += step;
				if (p.dist >= g) { // at a grid node: snap, maybe turn
					p.dist = 0;
					p.x = Math.round(p.x / g) * g;
					p.y = Math.round(p.y / g) * g;
					if (Math.random() < 0.22) {
						if (p.dx) { p.dy = pick([-1, 1]); p.dx = 0; } else { p.dx = pick([-1, 1]); p.dy = 0; }
					}
				}
				p.trail.push(p.x, p.y);
				if (p.trail.length > 60) p.trail.splice(0, 2); // longer trace
				if (p.x < -g || p.x > f.w + g || p.y < -g || p.y > f.h + g) { f.items[i] = this.spawn(f); continue; }
				ctx.strokeStyle = p.color;
				ctx.lineWidth = Math.max(1, 1.2 * f.scale);
				const n = p.trail.length / 2;
				for (let t = 1; t < n; t++) {
					ctx.globalAlpha = (t / n) * 0.7;
					ctx.beginPath();
					ctx.moveTo(p.trail[(t - 1) * 2], p.trail[(t - 1) * 2 + 1]);
					ctx.lineTo(p.trail[t * 2], p.trail[t * 2 + 1]);
					ctx.stroke();
				}
				dot(ctx, p.x, p.y, 2.2 * Math.max(0.7, f.scale), p.color, 1, 10 * Math.max(0.6, f.scale));
			}
			// glitch band: a row of flickering pixels for a short time
			s.nextGlitch -= dt;
			if (s.nextGlitch <= 0) { s.glitch = 0.18; s.glitchY = rand(0, f.h); s.nextGlitch = rand(1.5, 4); }
			if (s.glitch > 0) {
				s.glitch -= dt;
				for (let x = 0; x < f.w; x += g / 2) {
					if (Math.random() < 0.35) {
						ctx.globalAlpha = rand(0.3, 0.9);
						ctx.fillStyle = Math.random() < 0.5 ? '#ff2bd6' : '#00f0ff';
						ctx.fillRect(x + rand(-4, 4), s.glitchY + rand(-3, 3), rand(2, g), 2);
					}
				}
			}
		}
	},

	// Snow: the look of "rising light", but falling slowly with changing wind;
	//       each flake sways from left to right
	snow: {
		init(f) {
			f.state = { wind: 0.15, target: 0.15, next: f.preview ? 6 : 60 };
			f.items = Array.from({ length: f.count(110, 22) }, () => this.spawn(f, true));
		},
		spawn(f, anywhere) {
			const depth = Math.random(); // bigger flakes are nearer and faster
			return {
				x: rand(-f.w * 0.1, f.w * 1.1), y: anywhere ? rand(-10, f.h) : rand(-20, -5),
				vy: (f.h / (rand(22, 40) * (f.preview ? 0.18 : 1))) * (0.6 + depth * 0.7) * 0.75,
				size: rand(1.5, 2.5) * (f.preview ? 0.75 : 1),
				sway: rand(8, 22) * (f.preview ? 0.2 : f.scale), rate: rand(0.4, 1.1) * (f.preview ? 3 : 1), phase: rand(0, 6.28), sx: 0
			};
		},
		frame(f, dt, ctx) {
			const s = f.state;
			s.next -= dt;
			if (s.next <= 0) { s.target = rand(-0.4, 0.45); s.next = f.preview ? 6 : 60; }
			s.wind += (s.target - s.wind) * Math.min(1, dt * 0.3);
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				p.y += p.vy * dt;
				p.x += p.vy * s.wind * dt;
				if (p.x < -20) p.x += f.w + 40;
				if (p.x > f.w + 20) p.x -= f.w + 40;
				if (p.y > f.h + 10) { f.items[i] = this.spawn(f, false); continue; }
				const x = p.x + Math.sin(f.clock * p.rate + p.phase) * p.sway;
				const life = p.y / f.h;
				dot(ctx, x, p.y, p.size, '#ffffff', (life < 0.05 ? life * 20 : 1) * 0.85);
			}
		}
	},

	// Matrix: green characters move like snakes on a grid (as in cyberpunk)
	//         and leave a long trace that fades; no pulsing
	matrix: {
		chars: 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789',
		tall: 1.3, // characters are drawn 30 % higher, so they look square, not squished
		init(f) {
			f.state = { size: f.preview ? 6 : 16 };
			f.items = Array.from({ length: f.count(40, 6) }, () => this.spawn(f));
		},
		spawn(f) {
			const size = f.state.size;
			const down = Math.random() < 0.6; // mostly downwards, like the film
			return {
				cx: Math.floor(rand(0, f.w / size)), cy: Math.floor(rand(0, f.h / (size * this.tall))),
				dx: down ? 0 : pick([-1, 1]), dy: down ? 1 : 0,
				speed: rand(5.25, 10.5), step: 0, len: Math.round(rand(22, 40)), trail: [] // speed: cells per second
			};
		},
		frame(f, dt, ctx) {
			const size = f.state.size;
			const rowH = size * this.tall;
			const cols = Math.ceil(f.w / size), rows = Math.ceil(f.h / rowH);
			ctx.save();
			ctx.scale(1, this.tall); // y values below are divided by "tall"
			ctx.font = `${size}px monospace`;
			ctx.textBaseline = 'top';
			ctx.textAlign = 'center';
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				p.step += p.speed * dt;
				while (p.step >= 1) { // move one cell, maybe turn
					p.step -= 1;
					p.trail.push({ x: p.cx, y: p.cy, ch: pick(this.chars) });
					if (p.trail.length > p.len) p.trail.shift();
					if (Math.random() < 0.18) {
						if (p.dx) { p.dy = pick([-1, 1, 1]); p.dx = 0; } else { p.dx = pick([-1, 1]); p.dy = 0; }
					}
					p.cx += p.dx;
					p.cy += p.dy;
				}
				if (p.cx < -1 || p.cx > cols || p.cy < -1 || p.cy > rows) { f.items[i] = this.spawn(f); continue; }
				if (Math.random() < dt * 4 && p.trail.length) pick(p.trail).ch = pick(this.chars);
				const n = p.trail.length;
				ctx.fillStyle = '#00ff41';
				for (let k = 0; k < n; k++) {
					ctx.globalAlpha = ((k + 1) / (n + 1)) * 0.75;
					ctx.fillText(p.trail[k].ch, p.trail[k].x * size + size / 2, p.trail[k].y * size);
				}
				ctx.globalAlpha = 0.95;
				ctx.fillStyle = '#d6ffd6';
				ctx.fillText(p.head || (p.head = pick(this.chars)), p.cx * size + size / 2, p.cy * size);
				if (Math.random() < dt * 8) p.head = pick(this.chars);
			}
			ctx.restore();
		}
	},

	// 7: fireflies: soft green-yellow lights that wander and pulse
	fireflies: {
		init(f) {
			f.items = Array.from({ length: f.count(38, 7) }, () => ({
				x: rand(0, f.w), y: rand(0, f.h), angle: rand(0, 6.28), turn: 0,
				speed: rand(6, 15) * f.scale, phase: rand(0, 6.28), rate: rand(0.3, 0.7), size: rand(1.8, 2.8)
			}));
		},
		frame(f, dt, ctx) {
			for (const p of f.items) {
				p.turn += rand(-1, 1) * dt;
				p.turn *= 1 - dt * 0.6;
				p.angle += p.turn * dt * 0.5;
				p.x += Math.cos(p.angle) * p.speed * dt;
				p.y += Math.sin(p.angle) * p.speed * dt;
				if (p.x < -10) p.x = f.w + 10; if (p.x > f.w + 10) p.x = -10;
				if (p.y < -10) p.y = f.h + 10; if (p.y > f.h + 10) p.y = -10;
				const pulse = Math.pow(Math.max(0, Math.sin(f.clock * p.rate + p.phase)), 3);
				const light = 0.2 + pulse * 0.8;
				// wide soft halo + normal glow
				ctx.globalAlpha = light * 0.35;
				const halo = p.size * (12 + pulse * 14);
				ctx.drawImage(glow('#c8ff4a'), p.x - halo / 2, p.y - halo / 2, halo, halo);
				dot(ctx, p.x, p.y, p.size, '#e6ff8a', light, p.size * (7 + pulse * 8));
			}
		}
	},

	// 8: void vortex: purple pixels spiral into the centre
	void: {
		colors: ['#b388ff', '#7c4dff', '#e0c3ff', '#9b59ff'],
		init(f) {
			f.items = Array.from({ length: f.count(150, 25) }, () => this.spawn(f, true));
		},
		spawn(f, anywhere) {
			const max = Math.hypot(f.w, f.h) / 2;
			return { r: anywhere ? rand(max * 0.05, max) : rand(max * 0.8, max * 1.05), a: rand(0, 6.28), color: pick(this.colors), size: rand(1.2, 2.4) };
		},
		frame(f, dt, ctx) {
			const cx = f.w / 2;
			const cy = f.h / 2;
			const max = Math.hypot(f.w, f.h) / 2;
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				const near = 1 - p.r / max; // 0 outside, 1 in the centre
				p.a += dt * (0.12 + near * near * 2.2);
				p.r -= dt * max * (0.02 + near * 0.12);
				if (p.r < 4) { f.items[i] = this.spawn(f, false); continue; }
				const x = cx + Math.cos(p.a) * p.r;
				const y = cy + Math.sin(p.a) * p.r * 0.75;
				const alpha = Math.min(1, (1 - p.r / (max * 1.05)) * 2.2) * (p.r < max * 0.05 ? p.r / (max * 0.05) : 1);
				dot(ctx, x, y, p.size, p.color, alpha * 0.9);
			}
		}
	}
};

/*********************************************************************************/
/* Engine                                                                         */
/*********************************************************************************/

export class ParticleField {
	constructor(canvas, { preview = false } = {}) {
		this.canvas = canvas;
		this.ctx = canvas.getContext('2d');
		this.preview = preview;
		this.name = 'none';
		this.effect = null;
		this.items = [];
		this.state = {};
		this.clock = 0;
		this.raf = 0;
		this.last = 0;
		this.w = 0;
		this.h = 0;
		this.scale = 1;
		this.frame = this.frame.bind(this);
	}

	// Number of particles for this canvas size (reference: 1920 x 1080).
	count(full, min, byWidth = false) {
		const factor = byWidth ? this.w / 1920 : (this.w * this.h) / (1920 * 1080);
		return Math.max(min, Math.round(full * factor));
	}

	resize() {
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		this.w = this.canvas.clientWidth || 1;
		this.h = this.canvas.clientHeight || 1;
		this.canvas.width = Math.round(this.w * dpr);
		this.canvas.height = Math.round(this.h * dpr);
		this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		this.scale = this.preview ? 0.4 : Math.max(0.6, Math.min(1.4, this.h / 1080));
		if (this.effect) this.effect.init(this);
	}

	set(name) {
		this.name = EFFECTS[name] !== undefined ? name : 'none';
		this.effect = EFFECTS[this.name];
		this.items = [];
		this.state = {};
		this.canvas.hidden = !this.effect;
		if (!this.effect) { this.stop(); this.clear(); return; }
		this.resize();
		this.start();
	}

	start() {
		if (this.raf || !this.effect) return;
		if (!enabled) { // animations disabled: draw one still frame
			this.clear();
			this.effect.frame(this, 0, this.ctx);
			this.ctx.globalAlpha = 1;
			this.ctx.globalCompositeOperation = 'source-over';
			return;
		}
		this.last = performance.now();
		this.raf = requestAnimationFrame(this.frame);
	}

	stop() {
		cancelAnimationFrame(this.raf);
		this.raf = 0;
	}

	clear() {
		this.ctx.clearRect(0, 0, this.w, this.h);
	}

	frame(now) {
		const dt = Math.min((now - this.last) / 1000, 0.05);
		this.last = now;
		this.clock += dt;
		this.clear();
		this.effect.frame(this, dt, this.ctx);
		this.ctx.globalAlpha = 1;
		this.raf = requestAnimationFrame(this.frame);
	}
}

/*********************************************************************************/
/* Full-screen background                                                         */
/*********************************************************************************/

let background = null;
let backgroundName = 'none';
let enabled = true;

/** "Disable animations": no background effect, previews show one still frame. */
export function setAnimationsEnabled(on) {
	enabled = on;
	if (background) background.set(on ? backgroundName : 'none');
}

export function setBackgroundEffect(name) {
	if (!background) {
		const canvas = document.getElementById('bgEffects');
		if (!canvas) return;
		background = new ParticleField(canvas);
		let timer = 0;
		window.addEventListener('resize', () => {
			clearTimeout(timer);
			timer = setTimeout(() => background.effect && background.resize(), 150);
		});
		// No drawing while the tab is hidden
		document.addEventListener('visibilitychange', () => {
			if (document.hidden) background.stop(); else if (enabled) background.start();
		});
	}
	backgroundName = name;
	background.set(enabled ? name : 'none');
}
