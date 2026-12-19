/*********************************************************************************/
/* Loading screen                                                                */
/*********************************************************************************/

import { t } from './i18n.js';

const PARTICLES = 40;
const STEP_TEXT = {
	1: 'initializingDatabase',
	2: 'loadingManifestData',
	3: 'fetchingPlayerData',
	4: 'processingInventory'
};

class LoadingScreen {
	constructor() {
		this.frame = document.getElementById('loadingFrame');
		this.bar = document.getElementById('loadingProgressBar');
		this.text = document.getElementById('loadingText');
		this.retry = document.getElementById('loadingRetry');
		this.progress = 0;
		this.target = 0;
		this.raf = 0;
		const particles = this.frame.querySelector('.loading-particles');
		if (particles && !particles.children.length) {
			// Slow particles: random position, speed (18–30 s) and start point
			let html = '';
			for (let i = 0; i < PARTICLES; i++) {
				const duration = 18 + Math.random() * 12;
				html += `<div class="particle" style="left:${(Math.random() * 100).toFixed(1)}%;` +
					`animation-duration:${duration.toFixed(1)}s;animation-delay:-${(Math.random() * duration).toFixed(1)}s"></div>`;
			}
			particles.innerHTML = html;
		}
	}

	show() {
		this.frame.classList.remove('closed', 'error');
		this.retry.hidden = true;
	}

	hide() {
		this.setProgress(100);
		setTimeout(() => this.frame.classList.add('closed'), 250);
	}

	setText(text) {
		this.text.textContent = text;
	}

	// Step 1–4 of the start-up sequence.
	setStep(step) {
		this.setText(t(STEP_TEXT[step] || 'loadingScreen'));
		this.setProgress(step * 22);
	}

	// Animate the bar to the target value.
	setProgress(target) {
		this.target = Math.max(this.target, Math.min(100, target));
		if (document.documentElement.classList.contains('no-anim')) { // animations disabled
			this.progress = this.target;
			this.bar.style.width = this.progress + '%';
			return;
		}
		if (this.raf) return;
		const animate = () => {
			this.progress += (this.target - this.progress) * 0.15;
			if (Math.abs(this.target - this.progress) < 0.5) this.progress = this.target;
			this.bar.style.width = this.progress + '%';
			this.raf = this.progress === this.target ? 0 : requestAnimationFrame(animate);
		};
		this.raf = requestAnimationFrame(animate);
	}

	showError(message, onRetry) {
		this.frame.classList.remove('closed');
		this.frame.classList.add('error');
		this.setText(`${t('error')}: ${message}`);
		if (onRetry) {
			this.retry.hidden = false;
			this.retry.textContent = t('retry');
			this.retry.onclick = () => { this.retry.hidden = true; this.frame.classList.remove('error'); onRetry(); };
		}
	}
}

let instance = null;
export function loading() {
	if (!instance) instance = new LoadingScreen();
	return instance;
}
