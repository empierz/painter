import { el } from '../utils/DOMUtils.js';

export class StatusBar {
    constructor(containerEl, eventBus, canvasManager) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this.canvasManager = canvasManager;

        this._cursorEl = el('span', { className: 'status-item' }, 'X: 0 Y: 0');
        this._zoomEl = el('span', { className: 'status-item' }, '100%');
        this._sizeEl = el('span', { className: 'status-item' },
            `${canvasManager.docWidth} x ${canvasManager.docHeight}`);

        this.container.append(this._cursorEl, this._zoomEl, this._sizeEl);

        eventBus.on('canvas:cursor-moved', ({ x, y }) => {
            this._cursorEl.textContent = `X: ${x}  Y: ${y}`;
        });

        eventBus.on('canvas:zoom-changed', ({ zoom }) => {
            this._zoomEl.textContent = `${Math.round(zoom * 100)}%`;
        });
    }

    updateSize(w, h) {
        this._sizeEl.textContent = `${w} x ${h}`;
    }
}
