import { el, clearChildren } from '../utils/DOMUtils.js';

export class HistoryPanel {
    constructor(containerEl, eventBus) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this._body = this.container.querySelector('.panel-body');
        this._listEl = el('div', { className: 'history-list' });
        this._body.appendChild(this._listEl);

        eventBus.on('history:state-changed', (state) => this._render(state));
    }

    _render(state) {
        clearChildren(this._listEl);
        if (!state || !state.entries) return;

        for (let i = 0; i < state.entries.length; i++) {
            const entry = state.entries[i];
            let cls = 'history-item';
            if (entry.isCurrent) cls += ' current';
            else if (i > state.entries.findIndex(e => e.isCurrent)) cls += ' future';

            const item = el('div', { className: cls }, entry.label);
            item.addEventListener('click', () => {
                this.eventBus.emit('history:jump-to', { index: i });
            });
            this._listEl.appendChild(item);
        }

        // Scroll to current
        const current = this._listEl.querySelector('.current');
        if (current) current.scrollIntoView({ block: 'nearest' });
    }
}
