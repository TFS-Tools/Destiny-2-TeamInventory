/*********************************************************************************/
/* Notifications (toast messages)                                               */
/*********************************************************************************/

const ICONS = { success: 'bx-check-circle', error: 'bx-x-circle', warning: 'bx-error', info: 'bx-info-circle' };

export function notify(message, type = 'info', duration = 4000) {
	const container = document.getElementById('notificationContainer');
	if (!container) return;
	const note = document.createElement('div');
	note.className = `notification ${type}`;
	note.setAttribute('role', type === 'error' ? 'alert' : 'status');
	const icon = document.createElement('i');
	icon.className = `bx ${ICONS[type] || ICONS.info} notification-icon`;
	const text = document.createElement('span');
	text.textContent = message;
	note.append(icon, text);
	container.appendChild(note);
	requestAnimationFrame(() => requestAnimationFrame(() => note.classList.add('show')));
	setTimeout(() => {
		note.classList.remove('show');
		setTimeout(() => note.remove(), 350);
	}, duration);
}
