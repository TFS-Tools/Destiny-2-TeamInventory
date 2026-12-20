/*********************************************************************************/
/* Background effects: small glowing pixels on one canvas                         */
/*********************************************************************************/
//
// The same engine draws the full-screen background and the small previews in
// the settings menu. Each effect has init(field) and frame(field, dt, ctx).
// Counts scale with the canvas area, so a preview shows the same look.

export const EFFECT_NAMES = ['none', 'rise', 'snow', 'rain', 'stars', 'fire', 'cyber', 'matrix', 'hive', 'fireflies', 'void', 'siva', 'pyramid'];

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

/*********************************************************************************/
/* Glyph rain (Matrix and Hive)                                                   */
/*********************************************************************************/

const MATRIX_CHARS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789';
// Destiny game symbols of fonts/destiny_symbols_common.otf: elements, abilities, supers,
// weapon types, vehicles, champions and activity icons (no controller, key or emoji glyphs)
const D2_GLYPHS = [
			0xE144, 0xE094, 0xE061, 0xE128, 0xEF36, 0xE095, 0xEF37, 0xEF38, 0xE057, 0xE127, 0xE112, 0xE097, 0xEF50, 0xE064,
			0xE120, 0xE093, 0xE096, 0xEF49, 0xE140, 0xE060, 0xE126, 0xE067, 0xE114, 0xEF48, 0xE062, 0xE123, 0xE124, 0xE115,
			0xEF51, 0xE056, 0xE119, 0xEF35, 0xE116, 0xEF34, 0xE143, 0xEEFE, 0xE058, 0xE122, 0xEEFB, 0xE063, 0xE121, 0xEEFD,
			0xEF33, 0xEF32, 0xE065, 0xE125, 0xE118, 0xEEFC, 0xE139, 0xE080, 0xE081, 0xE082, 0xE089, 0xE090, 0xEF52, 0xE083,
			0xE086, 0xE092, 0xE084, 0xE087, 0xE085, 0xE091, 0xE088, 0xEF0E, 0xEEFF, 0xEF00, 0xEF01, 0xEF02, 0xEF03, 0xEF53,
			0xEF04, 0xEF05, 0xEF0C, 0xEF07, 0xEF0A, 0xEF2E, 0xEF0B, 0xEF06, 0xEF09, 0xEF2D, 0xEF30, 0xEF0D, 0xEF08, 0xEF2C,
			0xEF47, 0xEF3C, 0xEF3D, 0xEF39, 0xEF3A, 0xEF3B, 0xE099, 0xE100, 0xE101, 0xE102, 0xE103, 0xE107, 0xE109, 0xE104,
			0xE105, 0xE106, 0xE155, 0xE156, 0xE108, 0xE113, 0xE152, 0xE153, 0xE154, 0xEF45, 0xE066, 0xE136, 0xE138, 0xE150,
			0xE151, 0xEF31, 0xE142, 0xE110, 0xE111, 0xE141, 0xE130, 0xE131, 0xE132, 0xE133, 0xE134, 0xE135, 0xE137, 0xEF44,
			0xE070, 0xE071, 0xE072, 0xE076, 0xE077, 0xE078, 0xE079, 0xE052, 0xE147, 0xE148, 0xEF2F, 0xE069, 0xE075, 0xE145,
			0xE146, 0xEF40, 0xEF41, 0xEF42, 0xEF43, 0xEF46
];
// Runes of fonts/hive_runes.ttf (traced from the "Hive Language Project"): A-Y and 1-5
const HIVE_GLYPHS = [...'ABCDEFGHIJKLMNOPQRSTUVWXY12345'].map(ch => ch.charCodeAt(0));

// Easter egg state per effect (double-click its option); see setEffectAlt()
const altMode = { matrix: false, hive: false };

// Glyph sprites: each glyph is drawn once per colour into a small canvas (fast drawing).
// cellW x cellH in CSS pixels; text glyphs are drawn 30 % higher (like the original Matrix).
function glyphCanvases(set, cellW, cellH, list, color) {
	const ratio = Math.min(window.devicePixelRatio || 1, 2);
	const w = Math.ceil(cellW * ratio), h = Math.ceil(cellH * ratio);
	return list.map(code => {
		const canvas = document.createElement('canvas');
		canvas.width = w; canvas.height = h;
		const c = canvas.getContext('2d');
		c.fillStyle = color;
		if (set.text) {
			c.scale(1, h / w);
			c.font = `${w}px monospace`;
			c.textAlign = 'center';
			c.textBaseline = 'top';
			c.fillText(code, w / 2, 0);
			return canvas;
		}
		const ch = String.fromCharCode(code);
		let fontPx = w * 0.86;
		c.font = `${fontPx}px ${set.family}`;
		const m = c.measureText(ch); // wide symbols (weapons) are made smaller to fit the cell
		const size = Math.max(m.actualBoundingBoxLeft + m.actualBoundingBoxRight, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
		if (size > w * 0.9) { fontPx *= (w * 0.9) / size; c.font = `${fontPx}px ${set.family}`; }
		const n = c.measureText(ch);
		const x = (w - n.actualBoundingBoxLeft - n.actualBoundingBoxRight) / 2 + n.actualBoundingBoxLeft;
		const y = (h + n.actualBoundingBoxAscent - n.actualBoundingBoxDescent) / 2;
		if (set.bold) { // thin traced strokes: a bit bolder
			c.strokeStyle = color;
			c.lineWidth = Math.max(1, w * set.bold);
			c.lineJoin = 'round';
			c.strokeText(ch, x, y);
		}
		c.fillText(ch, x, y);
		return canvas;
	});
}

// Icon shapes of the sidebar jump buttons (#anchorExo, #anchorInv, #anchorVault):
// shown for the Destiny symbols until the font is loaded
function iconCanvases(size, color) {
	const shapes = [...document.querySelectorAll('.sidebarAnchors svg')].map(svg => {
		const [, , w, h] = (svg.getAttribute('viewBox') || '0 0 1 1').split(/[\s,]+/).map(Number);
		const shape = new Path2D();
		for (const el of svg.querySelectorAll('path')) {
			const move = /translate\(\s*([-\d.]+)[\s,]+([-\d.]+)\s*\)/.exec(el.getAttribute('transform') || '');
			const matrix = new DOMMatrix();
			if (move) matrix.translateSelf(Number(move[1]), Number(move[2]));
			shape.addPath(new Path2D(el.getAttribute('d')), matrix);
		}
		return { shape, w, h };
	}).filter(s => s.w && s.h);
	const ratio = Math.min(window.devicePixelRatio || 1, 2);
	return shapes.map(({ shape, w, h }) => {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = Math.ceil(size * ratio);
		const c = canvas.getContext('2d');
		const scale = (size * ratio * 0.86) / Math.max(w, h);
		c.translate((canvas.width - w * scale) / 2, (canvas.height - h * scale) / 2);
		c.scale(scale, scale);
		c.fillStyle = color;
		c.fill(shape);
		return canvas;
	});
}

// Effect factory: glyphs move like snakes on a grid and leave a long trace that fades.
// getSet(alt) returns the glyph set: { text } or { family, codes, bold, icons } plus colours.
// Trail length factor: a shorter trail fades out faster (Hive: twice as fast as Matrix)
const FADE = { matrix: 1, hive: 0.5 };

function glyphRain(name, getSet) {
	return {
		init(f) {
			const set = getSet(altMode[name]);
			const text = !!set.text;
			const cellW = text ? (f.preview ? 6 : 16) : (f.preview ? 7 : 18);
			const cellH = text ? cellW * 1.3 : cellW;
			f.state = { set, cellW, cellH, sprites: null };
			const store = (trail, head) => { f.state.sprites = { trail, head, count: trail.length }; };
			if (text) {
				const chars = [...set.text];
				store(glyphCanvases(set, cellW, cellH, chars, set.trail), glyphCanvases(set, cellW, cellH, chars, set.head));
			} else {
				if (set.icons) {
					const t = iconCanvases(cellW, set.trail);
					if (t.length) store(t, iconCanvases(cellW, set.head));
				}
				if (document.fonts && document.fonts.load) {
					document.fonts.load(`${cellW}px ${set.family}`, String.fromCharCode(set.codes[0])).then(faces => {
						if (!faces.length || f.state.set !== set) return; // mode changed while loading
						store(glyphCanvases(set, cellW, cellH, set.codes, set.trail), glyphCanvases(set, cellW, cellH, set.codes, set.head));
						for (const p of f.items) { // old indexes belong to the fallback icons
							p.head = undefined;
							for (const t of p.trail) t.ch = this.glyph(f);
						}
					}).catch(() => {});
				}
			}
			f.items = Array.from({ length: f.count(40, 6) }, () => this.spawn(f));
		},
		glyph(f) {
			return f.state.sprites ? Math.floor(Math.random() * f.state.sprites.count) : -1;
		},
		spawn(f) {
			const down = Math.random() < 0.6; // mostly downwards, like the film
			return {
				cx: Math.floor(rand(0, f.w / f.state.cellW)), cy: Math.floor(rand(0, f.h / f.state.cellH)),
				dx: down ? 0 : pick([-1, 1]), dy: down ? 1 : 0,
				speed: rand(3.94, 7.88), step: 0, len: Math.round(rand(22, 40) * FADE[name]), trail: [] // speed: cells per second (25 % slower than before)
			};
		},
		draw(f, ctx, ch, x, y, head) {
			const sprites = f.state.sprites;
			if (!sprites || ch < 0 || ch >= sprites.count) return; // font not loaded yet
			const { cellW, cellH } = f.state;
			ctx.drawImage((head ? sprites.head : sprites.trail)[ch], x * cellW, y * cellH, cellW, cellH);
		},
		frame(f, dt, ctx) {
			const cols = Math.ceil(f.w / f.state.cellW), rows = Math.ceil(f.h / f.state.cellH);
			for (let i = 0; i < f.items.length; i++) {
				const p = f.items[i];
				p.step += p.speed * dt;
				while (p.step >= 1) { // move one cell, maybe turn
					p.step -= 1;
					p.trail.push({ x: p.cx, y: p.cy, ch: this.glyph(f) });
					if (p.trail.length > p.len) p.trail.shift();
					if (Math.random() < 0.18) {
						if (p.dx) { p.dy = pick([-1, 1, 1]); p.dx = 0; } else { p.dx = pick([-1, 1]); p.dy = 0; }
					}
					p.cx += p.dx;
					p.cy += p.dy;
				}
				if (p.cx < -1 || p.cx > cols || p.cy < -1 || p.cy > rows) { f.items[i] = this.spawn(f); continue; }
				if (Math.random() < dt * 4 && p.trail.length) pick(p.trail).ch = this.glyph(f);
				const n = p.trail.length;
				for (let k = 0; k < n; k++) {
					ctx.globalAlpha = ((k + 1) / (n + 1)) * 0.75;
					this.draw(f, ctx, p.trail[k].ch, p.trail[k].x, p.trail[k].y, false);
				}
				ctx.globalAlpha = 0.95;
				if (p.head === undefined || p.head < 0) p.head = this.glyph(f);
				this.draw(f, ctx, p.head, p.cx, p.cy, true);
				if (Math.random() < dt * 8) p.head = this.glyph(f);
			}
		}
	};
}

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

	// Matrix: green characters move like snakes on a grid (as in the film) and leave a
	//         long trace that fades. Easter egg (double-click the option): Destiny symbols.
	matrix: glyphRain('matrix', (alt) => alt
		? { family: '"Destiny Symbols"', codes: D2_GLYPHS, icons: true, trail: '#00ff41', head: '#d6ffd6' }
		: { text: MATRIX_CHARS, trail: '#00ff41', head: '#d6ffd6' }),

	// Hive: dark brown Hive runes in the same snake movement.
	//       Easter egg (double-click the option): the runes turn Matrix green.
	hive: glyphRain('hive', (alt) => ({
		family: '"Hive Runes"', codes: HIVE_GLYPHS, bold: 0.05,
		trail: alt ? '#00ff41' : '#6e4a26', head: alt ? '#d6ffd6' : '#94683c'
	})),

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
	},

	// 10: SIVA: dark grey blocks stand on one corner along the bottom of the page. Thin
	//     and thick SIVA-red strings cover them, and tentacles grow from the base to the
	//     top: they sway, jiggle and search (the tip follows a target that changes).
	// Pyramid ships: one dark ship at a time flies on a horizontal line. It fades in
	//                and out at random while it travels, and it starts and ends far
	//                enough from the screen edges that it never touches them.
	pyramid: {
		init(f) {
			const accent = getComputedStyle(document.documentElement).getPropertyValue('--grad0').trim() || '#8aa';
			f.state = { ship: null, wait: f.preview ? rand(0.2, 0.8) : rand(0.5, 1.5), accent };
		},
		spawn(f) {
			const size = f.preview ? f.h * rand(0.16, 0.24) : rand(38, 80) * f.scale;
			const margin = size * 1.2 + Math.min(f.w, f.h) * 0.03; // distance to every edge
			const dir = Math.random() < 0.5 ? 1 : -1;
			const life = rand(6, 11);
			const speed = rand(0.04, 0.09) * f.w / (f.preview ? 4 : 6); // px per second
			const travel = Math.min(speed * life, f.w - 2 * margin);
			const from = rand(margin, f.w - margin - travel);
			return {
				x: dir > 0 ? from : f.w - from, y: rand(margin, f.h - margin), dir, size,
				speed: travel / life, life, age: 0, alpha: 0, target: rand(0.5, 1), next: rand(0.4, 1.5),
				lean: rand(-0.12, 0.12)
			};
		},
		draw(ctx, p, accent) {
			const { x, y, size: s, dir } = p;
			// Inverted pyramid seen from the side: wide top, sharp point below, two faces.
			const top = y - s * 0.45, tip = y + s * 0.75;
			const left = x - s * 0.6, right = x + s * 0.6, mid = x + dir * s * (0.12 + p.lean);
			ctx.globalAlpha = p.alpha;
			ctx.fillStyle = '#121216'; // shadow face
			ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(mid, top - s * 0.12); ctx.lineTo(x + p.lean * s, tip); ctx.closePath(); ctx.fill();
			ctx.fillStyle = '#26262c'; // lit face
			ctx.beginPath(); ctx.moveTo(mid, top - s * 0.12); ctx.lineTo(right, top); ctx.lineTo(x + p.lean * s, tip); ctx.closePath(); ctx.fill();
			// faint rim light in the theme colour
			ctx.globalAlpha = p.alpha * 0.55;
			ctx.strokeStyle = accent;
			ctx.lineWidth = Math.max(0.6, s * 0.025);
			ctx.beginPath(); ctx.moveTo(left, top); ctx.lineTo(mid, top - s * 0.12); ctx.lineTo(right, top); ctx.lineTo(x + p.lean * s, tip); ctx.closePath(); ctx.stroke();
		},
		frame(f, dt, ctx) {
			const st = f.state;
			if (!st.ship) {
				st.wait -= dt;
				if (st.wait <= 0 || dt === 0) st.ship = this.spawn(f); // still frame: show one ship
				else return;
			}
			const p = st.ship;
			p.age += dt;
			p.x += p.dir * p.speed * dt;
			// random fade in and out while it travels
			p.next -= dt;
			if (p.next <= 0) { p.target = Math.random() < 0.35 ? rand(0, 0.25) : rand(0.55, 1); p.next = rand(0.8, 2.2); }
			const end = Math.min(1, p.age / 1.2, (p.life - p.age) / 1.2); // soft start and end
			const goal = Math.max(0, end) * p.target;
			p.alpha += (goal - p.alpha) * Math.min(1, dt * 1.8);
			if (dt === 0) p.alpha = 0.8;
			this.draw(ctx, p, st.accent);
			if (p.age >= p.life) { st.ship = null; st.wait = f.preview ? rand(0.3, 1) : rand(1.5, 4); }
		}
	},

	siva: {
		init(f) {
			const k = f.preview ? 0.35 : f.scale;
			// Blocks: matt black octahedrons of one size, side by side: the left and right
			// corners of neighbours touch, nothing overlaps
			// SIVA octahedrons (like the SIVA cluster): standing on the lower point, seen a
			// little from above (front corner of the middle ring is lower), all the same and
			// symmetrical. Stacked dark metal layers with glowing red gaps, small studs.
			// Arc (the inside of a circle): the edges come in towards the viewer (lower and
			// bigger), the middle goes back (higher and smaller). Placed from the middle
			// outwards, so neighbours still touch at the corners.
			const R0 = 66 * k;                                  // half width at the edges
			const arc = (x) => { const u = Math.min(1, Math.abs(x - f.w / 2) / (f.w / 2)); return 1 - u * u; }; // 1 = middle (far)
			const rAt = (x) => R0 * (1 - 0.18 * arc(x));
			const make = (x) => {
				const a = arc(x), r = rAt(x);
				return { x, r, hh: r * 1.15, lift: a * R0 * 1.45, phase: Math.random() * 6.3,
					// studs: face (0 upper left, 1 upper right, 2 lower left, 3 lower right),
					// position in the face (u towards the ring, v across) and size
					studs: Array.from({ length: f.preview ? 4 : 9 }, () => ({
						face: Math.floor(Math.random() * 4), u: rand(0.25, 0.9), v: rand(0.15, 0.85), size: rand(0.06, 0.11)
					})) };
			};
			const blocks = [make(f.w / 2)];
			for (const dir of [-1, 1]) {
				let prev = blocks[0];
				while (Math.abs(prev.x - f.w / 2) < f.w / 2 + prev.r) {
					let x = prev.x + dir * 2 * prev.r;
					x = prev.x + dir * (prev.r + rAt(x)); // next half width
					const next = make(x);
					blocks.push(next);
					prev = next;
				}
			}
			blocks.sort((p, q) => arc(q.x) - arc(p.x)); // far ones (middle) first, near edges last
			// Tentacles that come straight up from the ground and grab the blocks (some
			// behind the block, drawn first; the others in front, drawn after it)
			const wraps = [];
			for (const b of blocks) {
				for (let i = 0, m = f.preview ? 3 : 6; i < m; i++) wraps.push(this.grab(b, k, true));
			}
			// Tentacles from the base
			const count = Math.max(4, Math.round((f.w / (f.preview ? 14 : 70))));
			const tentacles = Array.from({ length: count }, () => this.tentacle(f, k, true));
			// Floor: bundles of tentacle strands (like muscle fibres), drawn once into one
			// canvas; the frame only warps this picture a little
			// smooth floor line along the arc; each block goes into a hole in the floor
			const SINK = 0.4; // how deep a block goes into the floor (part of its half height)
			const floorTop = (x) => arc(x) * R0 * 1.45 + rAt(x) * 1.15 * (SINK + 0.18); // height above the base
			const floor = this.floor(f, k, floorTop, R0 * 1.45 + R0 * 1.15 * (SINK + 0.18) + 12 * k, blocks, SINK);
			f.state = { k, blocks, wraps, tentacles, floor, floorTop };
		},
		floor(f, k, top, H, blocks, sink) {
			const ratio = Math.min(window.devicePixelRatio || 1, 2);
			const canvas = document.createElement('canvas');
			canvas.width = Math.ceil(f.w * ratio);
			canvas.height = Math.ceil(H * ratio);
			const c = canvas.getContext('2d');
			c.scale(ratio, ratio);
			// y in the canvas: H is the base (bottom of the window)
			const edge = (x) => H - top(x);
			// holes: where a block goes into the floor (perspective ellipse)
			const holes = blocks.map(b => ({ b, x: b.x, y: H - b.lift - sink * b.hh,
				rx: b.r * (sink + 0.2), ry: b.r * 0.16 }));
			// strands flow around a hole like water around a post (potential flow around a
			// circle, squeezed to the hole ellipse): far away they run straight, near the
			// hole they move aside, pass close to it and come together again behind it.
			// Each strand passes a hole either behind it (above, -1) or in front (below, 1).
			const flowAround = (x, y, sides) => {
				for (const h of holes) {
					const sd = sides.get(h);
					if (!sd) continue;
					const side = sd.side;
					const sx = h.rx * 1.15, sy = h.ry * 1.6;     // the post (a bit larger than the hole)
					const u = (x - h.x) / sx;
					if (Math.abs(u) > 6) continue;
					let v0 = (y - h.y) / sy;
					if (Math.sign(v0) !== side) v0 = side * 0.02;  // keep its side
					// streamline: v - v / (u² + v²) = v0, solved by iteration
					let v = v0 + side * 1.2;
					for (let i = 0; i < 14; i++) v = v0 + v / (u * u + v * v);
					// each fibre moves aside by its own amount: they cross and tangle, and do
					// not bunch on one line round the hole
					v = v0 + (v - v0) * sd.str + side * sd.wob * Math.exp(-u * u * 0.5);
					// only keep clear of the hole itself (not of the larger post)
					const uh = u * 1.15, edgeV = Math.sqrt(Math.max(0, 1 - uh * uh)) / 1.6;
					if (Math.abs(v) < edgeV) v = side * edgeV;
					y = h.y + v * sy;
				}
				return y;
			};
			// shape: everything under the top line, dark flesh
			c.beginPath();
			c.moveTo(0, H);
			for (let x = 0; x <= f.w; x += 8) c.lineTo(x, edge(x));
			c.lineTo(f.w, H);
			c.closePath();
			const g = c.createLinearGradient(0, 0, 0, H);
			g.addColorStop(0, '#2a070c');
			g.addColorStop(1, '#0c0204');
			c.fillStyle = g;
			c.fill();
			c.save();
			c.clip();
			// bundles: groups of strands that follow the floor line; they are thick in the
			// middle and come together at both ends (spindle form, like a muscle)
			const bundles = [];
			for (let i = 0, n = Math.round(f.w * H / (f.preview ? 300 : 900)); i < n; i++) {
				bundles.push({ x0: rand(-0.2, 1) * f.w, len: rand(80, 320) * k, d: Math.random(),
					thick: rand(6, 16) * k, strands: Math.round(rand(7, 14)), tilt: rand(-0.12, 0.12), wave: rand(0, 6.3) });
			}
			bundles.sort((p, q) => p.d - q.d); // deeper (further up) first, nearer ones on top
			c.lineCap = 'round';
			for (const bd of bundles) {
				const depth = top(bd.x0 + bd.len / 2) + 4 * k; // room under the edge (down to the base)
				const light = 0.35 + bd.d * 0.65;                // nearer bundles are brighter
				for (let sI = 0; sI < bd.strands; sI++) {
					const off = (sI / (bd.strands - 1) - 0.5) * 2; // -1 .. 1 across the bundle
					const yAt = (x) => {
						const q = (x - bd.x0) / bd.len;
						return edge(x) + 4 * k + bd.d * Math.max(0, depth - 8 * k) + bd.tilt * (q - 0.5) * bd.len
							+ off * bd.thick * Math.sin(q * Math.PI) + Math.sin(q * 6 + bd.wave + off) * 1.2 * k;
					};
					// for each hole this strand crosses: pass behind (-1) or in front (1)
					const sides = new Map();
					for (const h of holes) {
						if (bd.x0 > h.x + h.rx * 7 || bd.x0 + bd.len < h.x - h.rx * 7) continue;
						const xs = Math.min(Math.max(h.x, bd.x0), bd.x0 + bd.len);
						sides.set(h, { side: yAt(xs) < h.y ? -1 : 1, str: rand(0.25, 1), wob: rand(-0.25, 0.35) });
					}
					const pts = [];
					for (let j = 0; j <= 32; j++) {
						const x = bd.x0 + j / 32 * bd.len;
						pts.push([x, flowAround(x, yAt(x), sides)]);
					}
					const w = rand(0.8, 2) * k * (0.6 + 0.4 * (1 - Math.abs(off)));
					const stroke = (width, col) => {
						c.strokeStyle = col;
						c.lineWidth = width;
						c.beginPath();
						pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
						c.stroke();
					};
					stroke(w * 2.2, `rgba(10, 0, 2, ${0.6})`);                            // dark gap between strands
					stroke(w, `rgba(${Math.round(120 + 90 * light)}, ${Math.round(12 + 20 * light)}, 30, 0.95)`); // strand
					stroke(w * 0.35, `rgba(255, 120, 120, ${0.25 * light})`);             // wet highlight
				}
			}
			c.restore();
			// holes and the blocks going into them
			for (const h of holes) {
				const b = h.b, by = H - b.lift; // lower point of the block in the canvas
				const ellipse = () => { c.beginPath(); c.ellipse(h.x, h.y, h.rx, h.ry, 0, 0, Math.PI * 2); };
				// black hole with a dark red rim
				ellipse();
				const hg = c.createRadialGradient(h.x, h.y, 0, h.x, h.y, h.rx);
				hg.addColorStop(0, '#000');
				hg.addColorStop(0.75, '#030001');
				hg.addColorStop(1, '#14030500');
				c.fillStyle = hg;
				c.fill();
				// block silhouette (lower half, down to its point), extended up to the top
				const silhouette = () => {
					c.beginPath();
					c.moveTo(b.x - b.r, by - b.hh);
					c.lineTo(b.x, by);
					c.lineTo(b.x + b.r, by - b.hh);
					c.lineTo(b.x + b.r, 0);
					c.lineTo(b.x - b.r, 0);
					c.closePath();
				};
				// cut the block free: above the hole centre line, and inside the hole
				c.save();
				c.globalCompositeOperation = 'destination-out';
				c.save(); c.beginPath(); c.rect(0, 0, f.w, h.y); c.clip(); silhouette(); c.fill(); c.restore();
				c.save(); ellipse(); c.clip(); silhouette(); c.fill(); c.restore();
				c.restore();
				// the part of the block inside the hole gets dark (shadow of the hole)
				c.save();
				ellipse(); c.clip();
				silhouette(); c.clip();
				const sg = c.createLinearGradient(0, h.y - h.ry, 0, h.y + h.ry);
				sg.addColorStop(0, 'rgba(0, 0, 0, 0.15)');
				sg.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
				c.fillStyle = sg;
				c.fillRect(h.x - h.rx, h.y - h.ry, h.rx * 2, h.ry * 2);
				c.restore();
			}
			// glowing top line
			c.beginPath();
			for (let x = 0; x <= f.w; x += 8) (x ? c.lineTo(x, edge(x)) : c.moveTo(x, edge(x)));
			c.strokeStyle = 'rgba(255, 50, 60, 0.35)';
			c.lineWidth = 1.5 * k;
			c.shadowColor = 'rgba(255, 30, 50, 0.9)';
			c.shadowBlur = 10 * k;
			c.stroke();
			return { canvas, H, ratio };
		},
		// Tentacle that comes straight up from the ground and grabs a point on the block
		grab(b, k, start) {
			const side = pick([-1, 1]);
			const h = rand(0.75, 1.65) * b.hh;                               // grab height (above the floor)
			const half = b.r * (1 - Math.abs(h - b.hh) / b.hh);              // half width there
			return {
				b, len: start ? rand(0, 1) : 0, grow: rand(0.25, 0.5), life: rand(4, 11),
				sx: b.x + side * rand(0.4, 1.6) * b.r,                       // start in the fibres
				depth: rand(0.08, 0.45),                                     // how deep in the floor
				run: rand(25, 70) * k,                                       // first along the fibres
				tx: b.x + side * rand(0.15, 0.9) * half, ty: h,              // grab point
				back: Math.random() < 0.3,                                   // behind the block
				bend: rand(-0.12, 0.12) * b.r,                               // only a slight curve
				width: (Math.random() < 0.3 ? rand(1.4, 2.4) : rand(0.6, 1.2)) * k,
				phase: rand(0, 6.3), speed: rand(1, 2)
			};
		},
		tentacle(f, k, start) {
			const thick = Math.random() < 0.3;
			return {
				x: rand(0, f.w), width: (thick ? rand(2.2, 3.6) : rand(0.7, 1.4)) * k,
				dir: pick([-1, 1]), run: rand(30, 90) * k, depth: rand(0.1, 0.6), // start in the fibres
				len: start ? rand(0, 1) : 0, // 0..1 of the target length
				max: rand(0.25, 0.8) * f.h, grow: rand(0.08, 0.2),
				phase: rand(0, 6.3), freq: rand(2, 4.5), speed: rand(0.8, 1.8), amp: rand(10, 28) * k,
				seek: 0, target: rand(-1, 1), timer: rand(1, 4), life: rand(6, 14)
			};
		},
		frame(f, dt, ctx) {
			const { k, blocks, wraps, tentacles } = f.state;
			// slow wave of the floor; the blocks in the floor move with it
			const warp = (x) => Math.sin(x * 0.012 + t * 0.9) * 2.2 * k + Math.sin(x * 0.031 - t * 1.4) * 1.1 * k;
			// a point in the muscle floor at x, part 'depth' of the way down from its top line
			const floorY = (x, depth) => { const tp = f.state.floorTop(x); return base - tp * (1 - depth) + warp(x) + 3.5 * k; };
			const bezier = (a, b, c, d, q) => {
				const m = 1 - q;
				return [m * m * m * a[0] + 3 * m * m * q * b[0] + 3 * m * q * q * c[0] + q * q * q * d[0],
					m * m * m * a[1] + 3 * m * m * q * b[1] + 3 * m * q * q * c[1] + q * q * q * d[1]];
			};
			const t = f.clock;
			const base = f.h;
			// faint red glow along the base
			const glow = ctx.createLinearGradient(0, base, 0, base - 160 * k);
			glow.addColorStop(0, 'rgba(255, 40, 50, 0.16)');
			glow.addColorStop(1, 'rgba(255, 40, 50, 0)');
			ctx.fillStyle = glow;
			ctx.fillRect(0, base - 160 * k, f.w, 160 * k);

			// fade: [from, to] points; at 'from' the string has the colour of the muscle
			// fibres (no glow), at 'to' its own red colour
			const FIBRE = ['255, 40, 50, 0', '175, 24, 30, 0.95', '255, 120, 120, 0.2'];
			const string = (points, width, alpha, fade) => {
				ctx.lineCap = 'round';
				ctx.lineJoin = 'round';
				const layers = [[width * 3.2, alpha * 0.18, '255, 40, 50'], [width, alpha, '235, 30, 45'], [width * 0.35, alpha * 0.8, '255, 150, 150']];
				for (let li = 0; li < 3; li++) {
					const [w, a, col] = layers[li];
					if (fade) {
						const g = ctx.createLinearGradient(fade[0][0], fade[0][1], fade[1][0], fade[1][1]);
						g.addColorStop(0, `rgba(${FIBRE[li]})`);
						g.addColorStop(1, `rgba(${col}, ${a})`);
						ctx.strokeStyle = g;
					} else ctx.strokeStyle = `rgba(${col}, ${a})`;
					ctx.lineWidth = Math.max(0.5, w);
					ctx.beginPath();
					points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
					ctx.stroke();
				}
			};

			// grabbing tentacles: a nearly straight line from the ground to the grab point
			const wrapParts = { back: [], front: [] };
			for (let i = 0; i < wraps.length; i++) {
				const w = wraps[i], b = w.b;
				w.life -= dt;
				w.len += (w.life > 0 ? w.grow : -w.grow * 1.5) * dt;
				if (w.len <= 0 && w.life <= 0) { wraps[i] = this.grab(b, k, false); continue; }
				w.len = Math.min(1, Math.max(0, w.len));
				if (w.len < 0.02) continue;
				const ty = base - b.lift - w.ty + warp(b.x) + 3.5 * k;
				// curve: starts in the fibres flowing sideways (towards the block), then bends
				// up and reaches the grab point from below
				const dir = w.tx >= w.sx ? 1 : -1;
				const P0 = [w.sx, floorY(w.sx, w.depth)];
				const P1 = [w.sx + dir * w.run, P0[1]];
				const P2 = [w.tx + w.bend, ty + (P0[1] - ty) * 0.55];
				const P3 = [w.tx, ty];
				const pts = [];
				for (let j = 0; j <= 16; j++) {
					const q = j / 16 * w.len;
					const [x, y] = bezier(P0, P1, P2, P3, q);
					pts.push([x + Math.sin(t * 8 + j * 1.9 + w.phase) * 0.5 * k * q * (1 - q) * 4, y]); // small tremble
				}
				const list = wrapParts[w.back ? 'back' : 'front'];
				list.push({ pts, w: w.width, fade: [P0, bezier(P0, P1, P2, P3, 0.45)] }); // base in fibre colour
			}
			for (const part of wrapParts.back) string(part.pts, part.w, 0.35, part.fade);

			// octahedrons: faces, studs, faint edges
			const path = (pts) => {
				ctx.beginPath();
				pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
				ctx.closePath();
			};
			const lerp = (p, q, s) => [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s];
			for (const b of blocks) {
				const { x, r, hh } = b, bb = base - b.lift + warp(x) + 3.5 * k, cy = bb - hh; // moves with the floor
				const T = [x, bb - 2 * hh], B = [x, bb], L = [x - r, cy], R = [x + r, cy];
				const F = [x, cy + 0.14 * hh]; // front corner (seen from above)
				const pulse = 0.75 + 0.25 * Math.sin(t * 1.4 + b.phase);
				// red glow behind the block
				const halo = ctx.createRadialGradient(x, cy, 0, x, cy, r * 1.5);
				halo.addColorStop(0, `rgba(220, 20, 40, ${0.16 * pulse})`);
				halo.addColorStop(1, 'rgba(220, 20, 40, 0)');
				ctx.fillStyle = halo;
				ctx.fillRect(x - r * 1.5, cy - r * 1.5, r * 3, r * 3);
				// faces: dark metal, light from the upper left
				const face = (pts, c0, c1) => {
					const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
					g.addColorStop(0, c0);
					g.addColorStop(1, c1);
					path(pts);
					ctx.fillStyle = g;
					ctx.fill();
				};
				face([T, L, F], '#3a3a40', '#222226');
				face([T, R, F], '#26262b', '#141417');
				face([B, L, F], '#1c1c20', '#0e0e10');
				face([B, R, F], '#141417', '#08080a');
				// studs: small dark pyramids on the faces
				const faces = [[T, L, F], [T, R, F], [B, L, F], [B, R, F]];
				for (const st of b.studs) {
					const [A, P, Q] = faces[st.face];
					const c = lerp(A, lerp(P, Q, st.v), st.u);
					const sz = st.size * r * 1.3;
					ctx.fillStyle = '#4a4a52';
					path([[c[0], c[1] - sz], [c[0] - sz, c[1]], [c[0], c[1] + sz * 0.6]]);
					ctx.fill();
					ctx.fillStyle = '#0c0c0e';
					path([[c[0], c[1] - sz], [c[0] + sz, c[1]], [c[0], c[1] + sz * 0.6]]);
					ctx.fill();
					ctx.strokeStyle = 'rgba(255, 60, 70, 0.25)'; // faint red rim
					ctx.stroke();
				}
				// faint outer and front edges
				ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
				ctx.lineWidth = 1;
				path([T, L, B, R]);
				ctx.stroke();
				ctx.beginPath();
				ctx.moveTo(T[0], T[1]); ctx.lineTo(F[0], F[1]); ctx.lineTo(B[0], B[1]);
				ctx.moveTo(L[0], L[1]); ctx.lineTo(F[0], F[1]); ctx.lineTo(R[0], R[1]);
				ctx.stroke();
			}

			// grabbing tentacles in front of the blocks
			// floor: one picture, drawn in thin vertical slices with a slow wave offset,
			// so the strands seem to breathe and move
			{
				const { canvas, H, ratio } = f.state.floor, slice = f.preview ? 3 : 6;
				for (let x = 0; x < f.w; x += slice) {
					let dy = warp(x);
					for (const b of blocks) { // near a block the floor moves as one piece with it
						const d = Math.abs(x + slice / 2 - b.x) / (b.r * 1.3);
						if (d < 1) { const wgt = d < 0.75 ? 1 : (1 - d) / 0.25; dy = dy + (warp(b.x) - dy) * wgt; }
					}
					ctx.drawImage(canvas, x * ratio, 0, slice * ratio, H * ratio, x, base - H + dy + 3.5 * k, slice + 0.5, H); // a little lower: no gap at the bottom
				}
			}
			for (const part of wrapParts.front) string(part.pts, part.w, 0.85, part.fade);

			// tentacles
			for (let i = 0; i < tentacles.length; i++) {
				const p = tentacles[i];
				p.life -= dt;
				p.len += (p.life > 0 ? p.grow : -p.grow * 1.6) * dt;
				if (p.len <= 0 && p.life <= 0) { tentacles[i] = this.tentacle(f, k, false); continue; }
				p.len = Math.min(1, Math.max(0, p.len));
				p.timer -= dt;
				if (p.timer <= 0) { p.target = rand(-1, 1); p.timer = rand(1.2, 3.5); } // search a new direction
				p.seek += (p.target - p.seek) * Math.min(1, dt * 1.2);
				const len = p.len * p.max;
				if (len < 2) continue;
				const n = 22;
				const pts = [];
				// curve: starts in the fibres flowing sideways, then bends up
				const P0 = [p.x, floorY(p.x, p.depth)];
				const P1 = [p.x + p.dir * p.run, P0[1]];
				const P2 = [p.x + p.dir * p.run * 1.4, P0[1] - p.max * 0.35];
				const P3 = [p.x + p.dir * p.run * 1.4, P0[1] - p.max];
				for (let j = 0; j <= n; j++) {
					const q = j / n, qq = q * p.len; // grow along the curve
					const [cx, cy] = bezier(P0, P1, P2, P3, qq);
					const up = Math.max(0, (qq - 0.25) / 0.75); // sway only on the upright part
					const sway = Math.sin(qq * p.freq + t * p.speed + p.phase) * p.amp * up
						+ Math.sin(t * 9 + j * 1.7 + p.phase) * 0.8 * k * up; // jiggle
					const reach = p.seek * p.max * 0.35 * up * up; // the tip leans to its target
					pts.push([cx + sway + reach, cy]);
				}
				const fade = [P0, bezier(P0, P1, P2, P3, 0.3)]; // base in fibre colour
				// thinner to the tip: draw in 3 parts
				for (let part = 0; part < 3; part++) {
					const a = Math.floor(part * n / 3), b2 = Math.floor((part + 1) * n / 3);
					string(pts.slice(a, b2 + 1), p.width * (1 - part * 0.3), 0.9 - part * 0.2, fade);
				}
			}
			ctx.globalAlpha = 1;
		}
	}
};

/*********************************************************************************/
/* Engine                                                                         */
/*********************************************************************************/

const fields = new Set(); // all fields, so an easter egg change can restart them

/** Easter egg per effect (double-click its option): matrix -> Destiny symbols,
 *  hive -> Matrix green. */
export function setEffectAlt(name, on) {
	if (!(name in altMode)) return;
	altMode[name] = !!on;
	for (const f of fields) {
		if (f.name !== name || !f.effect) continue;
		f.items = [];
		f.effect.init(f);
		if (!f.raf) f.start(); // still frame (animations off or preview) is drawn again
	}
}

export class ParticleField {
	constructor(canvas, { preview = false } = {}) {
		fields.add(this);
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
