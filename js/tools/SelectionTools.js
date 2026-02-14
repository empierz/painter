import { Tool } from './Tool.js';
import { normalizeRect } from '../utils/MathUtils.js';

export class RectMarqueeTool extends Tool {
    constructor(eventBus, selectionManager, canvasManager) {
        super('marquee-rect', 'Rectangular Marquee', '⬜', 'crosshair', 'm', eventBus);
        this.selectionManager = selectionManager;
        this.canvasManager = canvasManager;
        this._startX = 0;
        this._startY = 0;
        this._isSelecting = false;
    }

    onPointerDown(x, y, e) {
        this._isSelecting = true;
        this._startX = x;
        this._startY = y;
    }

    onPointerMove(x, y, e) {
        if (!this._isSelecting) return;
        this.canvasManager.clearOverlay();
        const ctx = this.canvasManager.overlayCtx;
        let { x: rx, y: ry, width: rw, height: rh } = normalizeRect(this._startX, this._startY, x, y);

        if (e.shiftKey) {
            const s = Math.max(rw, rh);
            rw = rh = s;
        }

        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerUp(x, y, e) {
        if (!this._isSelecting) return;
        this._isSelecting = false;
        this.canvasManager.clearOverlay();

        let { x: rx, y: ry, width: rw, height: rh } = normalizeRect(this._startX, this._startY, x, y);
        if (e.shiftKey) {
            const s = Math.max(rw, rh);
            rw = rh = s;
        }

        if (rw > 1 && rh > 1) {
            this.selectionManager.selectRect(rx, ry, rw, rh);
        } else {
            this.selectionManager.deselect();
        }
    }

    getProperties() { return []; }
}

export class EllipseMarqueeTool extends Tool {
    constructor(eventBus, selectionManager, canvasManager) {
        super('marquee-ellipse', 'Elliptical Marquee', '⬭', 'crosshair', null, eventBus);
        this.selectionManager = selectionManager;
        this.canvasManager = canvasManager;
        this._startX = 0;
        this._startY = 0;
        this._isSelecting = false;
    }

    onPointerDown(x, y, e) {
        this._isSelecting = true;
        this._startX = x;
        this._startY = y;
    }

    onPointerMove(x, y, e) {
        if (!this._isSelecting) return;
        this.canvasManager.clearOverlay();
        const ctx = this.canvasManager.overlayCtx;
        let { x: rx, y: ry, width: rw, height: rh } = normalizeRect(this._startX, this._startY, x, y);

        if (e.shiftKey) {
            const s = Math.max(rw, rh);
            rw = rh = s;
        }

        const cx = rx + rw / 2;
        const cy = ry + rh / 2;

        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw / 2, rh / 2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerUp(x, y, e) {
        if (!this._isSelecting) return;
        this._isSelecting = false;
        this.canvasManager.clearOverlay();

        let { x: rx, y: ry, width: rw, height: rh } = normalizeRect(this._startX, this._startY, x, y);
        if (e.shiftKey) {
            const s = Math.max(rw, rh);
            rw = rh = s;
        }

        if (rw > 1 && rh > 1) {
            this.selectionManager.selectEllipse(rx + rw / 2, ry + rh / 2, rw / 2, rh / 2);
        } else {
            this.selectionManager.deselect();
        }
    }

    getProperties() { return []; }
}

export class LassoTool extends Tool {
    constructor(eventBus, selectionManager, canvasManager) {
        super('lasso', 'Lasso', '◯', 'crosshair', 'l', eventBus);
        this.selectionManager = selectionManager;
        this.canvasManager = canvasManager;
        this._points = [];
        this._isSelecting = false;
    }

    onPointerDown(x, y, e) {
        this._isSelecting = true;
        this._points = [[x, y]];
    }

    onPointerMove(x, y, e) {
        if (!this._isSelecting) return;
        this._points.push([x, y]);

        this.canvasManager.clearOverlay();
        const ctx = this.canvasManager.overlayCtx;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(this._points[0][0], this._points[0][1]);
        for (let i = 1; i < this._points.length; i++) {
            ctx.lineTo(this._points[i][0], this._points[i][1]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerUp(x, y, e) {
        if (!this._isSelecting) return;
        this._isSelecting = false;
        this.canvasManager.clearOverlay();

        if (this._points.length >= 3) {
            this.selectionManager.selectLasso(this._points);
        }
        this._points = [];
    }

    getProperties() { return []; }
}
