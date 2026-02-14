import { Tool } from './Tool.js';

export class EraserTool extends Tool {
    constructor(eventBus, layerManager) {
        super('eraser', 'Eraser', '🧹', 'crosshair', 'e', eventBus);
        this.layerManager = layerManager;
        this.size = 20;
        this.opacity = 1.0;
        this.hardness = 1.0;
        this._isDrawing = false;
        this._lastPoint = null;
        this._preStrokeSnapshot = null;
    }

    onPointerDown(x, y, e) {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        this._isDrawing = true;
        this._lastPoint = { x, y };
        this._preStrokeSnapshot = layer.getSnapshot();
        this._erase(layer, x, y);
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerMove(x, y, e) {
        if (!this._isDrawing) return;
        const layer = this.layerManager.getActiveLayer();
        if (!layer) return;

        const dx = x - this._lastPoint.x;
        const dy = y - this._lastPoint.y;
        const dist = Math.hypot(dx, dy);
        const step = Math.max(1, this.size * 0.2);
        const steps = Math.ceil(dist / step);

        for (let i = 1; i <= steps; i++) {
            const t = i / steps;
            this._erase(layer, this._lastPoint.x + dx * t, this._lastPoint.y + dy * t);
        }

        this._lastPoint = { x, y };
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerUp(x, y, e) {
        if (!this._isDrawing) return;
        this._isDrawing = false;
        const layer = this.layerManager.getActiveLayer();
        this.eventBus.emit('history:push', {
            label: 'Eraser',
            snapshots: [{ layerId: layer.id, imageData: this._preStrokeSnapshot }]
        });
        this._preStrokeSnapshot = null;
    }

    _erase(layer, x, y) {
        const ctx = layer.ctx;
        const r = this.size / 2;
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = this.opacity;

        if (this.hardness >= 0.95) {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        } else {
            const gradient = ctx.createRadialGradient(x, y, r * this.hardness, x, y, r);
            gradient.addColorStop(0, 'rgba(0,0,0,1)');
            gradient.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    getProperties() {
        return [
            { type: 'slider', label: 'Size', key: 'size', value: this.size, min: 1, max: 200, step: 1 },
            { type: 'slider', label: 'Opacity', key: 'opacity', value: this.opacity, min: 0.01, max: 1, step: 0.01 },
            { type: 'slider', label: 'Hardness', key: 'hardness', value: this.hardness, min: 0, max: 1, step: 0.01 }
        ];
    }
}
