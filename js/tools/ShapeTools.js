import { Tool } from './Tool.js';
import { normalizeRect } from '../utils/MathUtils.js';

class ShapeTool extends Tool {
    constructor(id, name, icon, shortcut, eventBus, layerManager, canvasManager) {
        super(id, name, icon, 'crosshair', shortcut, eventBus);
        this.layerManager = layerManager;
        this.canvasManager = canvasManager;
        this.fillColor = '#000000';
        this.strokeColor = '#000000';
        this.strokeWidth = 2;
        this.fillEnabled = true;
        this.strokeEnabled = true;
        this._isDrawing = false;
        this._startX = 0;
        this._startY = 0;

        eventBus.on('color:foreground-changed', ({ color }) => {
            this.fillColor = color;
            this.strokeColor = color;
        });
    }

    onPointerDown(x, y, e) {
        this._isDrawing = true;
        this._startX = x;
        this._startY = y;
    }

    onPointerMove(x, y, e) {
        if (!this._isDrawing) return;
        this.canvasManager.clearOverlay();
        const ctx = this.canvasManager.overlayCtx;
        this._drawShape(ctx, this._startX, this._startY, x, y, e.shiftKey);
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerUp(x, y, e) {
        if (!this._isDrawing) return;
        this._isDrawing = false;
        this.canvasManager.clearOverlay();

        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        const preSnapshot = layer.getSnapshot();
        this._drawShape(layer.ctx, this._startX, this._startY, x, y, e.shiftKey);

        this.eventBus.emit('history:push', {
            label: this.name,
            snapshots: [{ layerId: layer.id, imageData: preSnapshot }]
        });
        this.eventBus.emit('canvas:needs-repaint');
    }

    _applyStyle(ctx) {
        if (this.fillEnabled) ctx.fillStyle = this.fillColor;
        if (this.strokeEnabled) {
            ctx.strokeStyle = this.strokeColor;
            ctx.lineWidth = this.strokeWidth;
        }
    }

    _drawShape(ctx, x1, y1, x2, y2, constrain) {}

    getProperties() {
        return [
            { type: 'slider', label: 'Stroke Width', key: 'strokeWidth', value: this.strokeWidth, min: 1, max: 50, step: 1 }
        ];
    }
}

export class RectShapeTool extends ShapeTool {
    constructor(eventBus, layerManager, canvasManager) {
        super('shape-rect', 'Rectangle', '▭', 'u', eventBus, layerManager, canvasManager);
    }

    _drawShape(ctx, x1, y1, x2, y2, constrain) {
        let { x, y, width, height } = normalizeRect(x1, y1, x2, y2);
        if (constrain) { const s = Math.max(width, height); width = height = s; }
        if (width < 1 || height < 1) return;

        ctx.save();
        this._applyStyle(ctx);
        if (this.fillEnabled) ctx.fillRect(x, y, width, height);
        if (this.strokeEnabled) ctx.strokeRect(x, y, width, height);
        ctx.restore();
    }
}

export class EllipseShapeTool extends ShapeTool {
    constructor(eventBus, layerManager, canvasManager) {
        super('shape-ellipse', 'Ellipse', '⬭', null, eventBus, layerManager, canvasManager);
    }

    _drawShape(ctx, x1, y1, x2, y2, constrain) {
        let { x, y, width, height } = normalizeRect(x1, y1, x2, y2);
        if (constrain) { const s = Math.max(width, height); width = height = s; }
        if (width < 1 || height < 1) return;

        ctx.save();
        this._applyStyle(ctx);
        ctx.beginPath();
        ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
        if (this.fillEnabled) ctx.fill();
        if (this.strokeEnabled) ctx.stroke();
        ctx.restore();
    }
}

export class LineShapeTool extends ShapeTool {
    constructor(eventBus, layerManager, canvasManager) {
        super('shape-line', 'Line', '╱', null, eventBus, layerManager, canvasManager);
        this.fillEnabled = false;
    }

    _drawShape(ctx, x1, y1, x2, y2, constrain) {
        ctx.save();
        ctx.strokeStyle = this.strokeColor;
        ctx.lineWidth = this.strokeWidth;
        ctx.lineCap = 'round';

        if (constrain) {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const angle = Math.atan2(dy, dx);
            const snapAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
            const len = Math.hypot(dx, dy);
            x2 = x1 + Math.cos(snapAngle) * len;
            y2 = y1 + Math.sin(snapAngle) * len;
        }

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
    }
}
