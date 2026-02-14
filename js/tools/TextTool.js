import { Tool } from './Tool.js';

export class TextTool extends Tool {
    constructor(eventBus, layerManager, canvasManager) {
        super('text', 'Text', 'T', 'text', 't', eventBus);
        this.layerManager = layerManager;
        this.canvasManager = canvasManager;
        this.fontFamily = 'Arial';
        this.fontSize = 24;
        this.fontBold = false;
        this.fontItalic = false;
        this.color = '#000000';
        this._inputEl = null;

        eventBus.on('color:foreground-changed', ({ color }) => {
            this.color = color;
        });
    }

    onPointerDown(x, y, e) {
        if (this._inputEl) {
            this._commitText();
            return;
        }

        this._textX = x;
        this._textY = y;

        // Create floating input
        const screenPos = this.canvasManager.canvasToScreen(x, y);
        const container = this.canvasManager.container;
        const containerRect = container.getBoundingClientRect();

        this._inputEl = document.createElement('textarea');
        this._inputEl.style.cssText = `
            position: absolute;
            left: ${screenPos.x}px;
            top: ${screenPos.y}px;
            min-width: 100px;
            min-height: 30px;
            background: transparent;
            border: 1px dashed rgba(255,255,255,0.5);
            color: ${this.color};
            font-family: ${this.fontFamily};
            font-size: ${this.fontSize * this.canvasManager.zoom}px;
            font-weight: ${this.fontBold ? 'bold' : 'normal'};
            font-style: ${this.fontItalic ? 'italic' : 'normal'};
            outline: none;
            resize: both;
            z-index: 100;
            padding: 2px;
            overflow: hidden;
            line-height: 1.2;
        `;
        container.appendChild(this._inputEl);
        this._inputEl.focus();

        this._inputEl.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this._cancelText();
            if (e.key === 'Enter' && e.ctrlKey) this._commitText();
        });
    }

    deactivate() {
        super.deactivate();
        if (this._inputEl) this._commitText();
    }

    _commitText() {
        if (!this._inputEl) return;
        const text = this._inputEl.value;
        this._inputEl.remove();
        this._inputEl = null;

        if (!text.trim()) return;

        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        const preSnapshot = layer.getSnapshot();
        const ctx = layer.ctx;
        ctx.save();
        ctx.font = `${this.fontItalic ? 'italic ' : ''}${this.fontBold ? 'bold ' : ''}${this.fontSize}px ${this.fontFamily}`;
        ctx.fillStyle = this.color;
        ctx.textBaseline = 'top';

        const lines = text.split('\n');
        const lineHeight = this.fontSize * 1.2;
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], this._textX, this._textY + i * lineHeight);
        }
        ctx.restore();

        this.eventBus.emit('history:push', {
            label: 'Text',
            snapshots: [{ layerId: layer.id, imageData: preSnapshot }]
        });
        this.eventBus.emit('canvas:needs-repaint');
    }

    _cancelText() {
        if (this._inputEl) {
            this._inputEl.remove();
            this._inputEl = null;
        }
    }

    getProperties() {
        return [
            { type: 'slider', label: 'Size', key: 'fontSize', value: this.fontSize, min: 8, max: 200, step: 1 },
            {
                type: 'select', label: 'Font', key: 'fontFamily', value: this.fontFamily,
                options: [
                    { value: 'Arial', label: 'Arial' },
                    { value: 'Helvetica', label: 'Helvetica' },
                    { value: 'Georgia', label: 'Georgia' },
                    { value: 'Times New Roman', label: 'Times New Roman' },
                    { value: 'Courier New', label: 'Courier New' },
                    { value: 'Verdana', label: 'Verdana' },
                    { value: 'Impact', label: 'Impact' },
                    { value: 'Comic Sans MS', label: 'Comic Sans MS' },
                ]
            }
        ];
    }
}
