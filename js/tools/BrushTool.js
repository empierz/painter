import { Tool } from './Tool.js';

export class BrushTool extends Tool {
    constructor(eventBus, layerManager) {
        super('brush', 'Brush', '🖌', 'crosshair', 'b', eventBus);
        this.layerManager = layerManager;
        this.size = 10;
        this.opacity = 1.0;
        this.hardness = 0.8;
        this.color = '#000000';
        this._isDrawing = false;
        this._lastPoint = null;
        this._strokeCanvas = null;
        this._strokeCtx = null;
        this._preStrokeSnapshot = null;

        eventBus.on('color:foreground-changed', ({ color }) => {
            this.color = color;
        });
    }

    onPointerDown(x, y, e) {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        this._isDrawing = true;
        this._lastPoint = { x, y };
        this._preStrokeSnapshot = layer.getSnapshot();

        this._strokeCanvas = document.createElement('canvas');
        this._strokeCanvas.width = layer.canvas.width;
        this._strokeCanvas.height = layer.canvas.height;
        this._strokeCtx = this._strokeCanvas.getContext('2d');

        this._stampBrush(x, y);
        this._applyStrokeToLayer();
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerMove(x, y, e) {
        if (!this._isDrawing) return;

        const dx = x - this._lastPoint.x;
        const dy = y - this._lastPoint.y;
        const dist = Math.hypot(dx, dy);
        const step = Math.max(1, this.size * 0.2);
        const steps = Math.ceil(dist / step);

        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            const ix = this._lastPoint.x + dx * t;
            const iy = this._lastPoint.y + dy * t;
            this._stampBrush(ix, iy);
        }

        this._lastPoint = { x, y };
        this._applyStrokeToLayer();
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerUp(x, y, e) {
        if (!this._isDrawing) return;
        this._isDrawing = false;
        this._applyStrokeToLayer();

        const layer = this.layerManager.getActiveLayer();
        this.eventBus.emit('history:push', {
            label: 'Brush Stroke',
            snapshots: [{ layerId: layer.id, imageData: this._preStrokeSnapshot }]
        });

        this._strokeCanvas = null;
        this._strokeCtx = null;
        this._preStrokeSnapshot = null;
    }

    _stampBrush(x, y) {
        const ctx = this._strokeCtx;
        const r = this.size / 2;

        if (this.hardness >= 0.95) {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        } else {
            const innerRadius = r * this.hardness;
            const gradient = ctx.createRadialGradient(x, y, innerRadius, x, y, r);
            gradient.addColorStop(0, this.color);
            const rgba = this._colorToRGBA(this.color, 0);
            gradient.addColorStop(1, rgba);
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    _applyStrokeToLayer() {
        const layer = this.layerManager.getActiveLayer();
        if (!layer) return;
        layer.restoreSnapshot(this._preStrokeSnapshot);
        layer.ctx.save();
        layer.ctx.globalAlpha = this.opacity;
        layer.ctx.drawImage(this._strokeCanvas, 0, 0);
        layer.ctx.restore();
    }

    _colorToRGBA(color, alpha) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return `rgba(${r},${g},${b},${alpha})`;
    }

    getProperties() {
        return [
            { type: 'slider', label: 'Size', key: 'size', value: this.size, min: 1, max: 200, step: 1 },
            { type: 'slider', label: 'Opacity', key: 'opacity', value: this.opacity, min: 0.01, max: 1, step: 0.01 },
            { type: 'slider', label: 'Hardness', key: 'hardness', value: this.hardness, min: 0, max: 1, step: 0.01 }
        ];
    }
}
