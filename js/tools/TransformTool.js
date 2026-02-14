import { Tool } from './Tool.js';

export class TransformTool extends Tool {
    constructor(eventBus, layerManager, canvasManager) {
        super('transform', 'Transform', '⤡', 'default', null, eventBus);
        this.layerManager = layerManager;
        this.canvasManager = canvasManager;
        this._active = false;
        this._preSnapshot = null;
        this._contentCanvas = null;
        this._bounds = null;
        this._dragType = null;
        this._dragStart = null;
        this._originalBounds = null;

        eventBus.on('transform:activate', () => this._startTransform());
    }

    _startTransform() {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        this._preSnapshot = layer.getSnapshot();
        this._contentCanvas = document.createElement('canvas');
        this._contentCanvas.width = layer.canvas.width;
        this._contentCanvas.height = layer.canvas.height;
        this._contentCanvas.getContext('2d').drawImage(layer.canvas, 0, 0);

        // Find content bounds
        const imgData = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
        const data = imgData.data;
        const w = layer.canvas.width;
        const h = layer.canvas.height;
        let minX = w, minY = h, maxX = 0, maxY = 0;
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (data[(y * w + x) * 4 + 3] > 0) {
                    minX = Math.min(minX, x);
                    minY = Math.min(minY, y);
                    maxX = Math.max(maxX, x);
                    maxY = Math.max(maxY, y);
                }
            }
        }

        if (maxX < minX) {
            this._bounds = { x: 0, y: 0, width: w, height: h };
        } else {
            this._bounds = { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
        }
        this._originalBounds = { ...this._bounds };
        this._active = true;
        this._drawHandles();
    }

    onPointerDown(x, y, e) {
        if (!this._active) return;

        const b = this._bounds;
        const handleSize = 6 / this.canvasManager.zoom;

        // Check corners and edges
        const corners = [
            { type: 'nw', x: b.x, y: b.y },
            { type: 'ne', x: b.x + b.width, y: b.y },
            { type: 'se', x: b.x + b.width, y: b.y + b.height },
            { type: 'sw', x: b.x, y: b.y + b.height },
        ];

        for (const c of corners) {
            if (Math.abs(x - c.x) < handleSize && Math.abs(y - c.y) < handleSize) {
                this._dragType = c.type;
                this._dragStart = { x, y, bounds: { ...this._bounds } };
                return;
            }
        }

        // Check if inside bounds = move
        if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) {
            this._dragType = 'move';
            this._dragStart = { x, y, bounds: { ...this._bounds } };
            return;
        }

        // Click outside = apply
        this._applyTransform();
    }

    onPointerMove(x, y, e) {
        if (!this._active || !this._dragType) return;

        const b = this._dragStart.bounds;
        const dx = x - this._dragStart.x;
        const dy = y - this._dragStart.y;

        if (this._dragType === 'move') {
            this._bounds.x = b.x + dx;
            this._bounds.y = b.y + dy;
        } else {
            const newBounds = { ...b };
            if (this._dragType.includes('n')) { newBounds.y = b.y + dy; newBounds.height = b.height - dy; }
            if (this._dragType.includes('s')) { newBounds.height = b.height + dy; }
            if (this._dragType.includes('w')) { newBounds.x = b.x + dx; newBounds.width = b.width - dx; }
            if (this._dragType.includes('e')) { newBounds.width = b.width + dx; }

            if (e.shiftKey) {
                const ratio = this._originalBounds.width / this._originalBounds.height;
                newBounds.height = newBounds.width / ratio;
            }

            this._bounds = newBounds;
        }

        this._renderPreview();
        this._drawHandles();
    }

    onPointerUp(x, y, e) {
        this._dragType = null;
        this._dragStart = null;
    }

    onKeyDown(e) {
        if (!this._active) return;
        if (e.key === 'Enter') this._applyTransform();
        if (e.key === 'Escape') this._cancelTransform();
    }

    _renderPreview() {
        const layer = this.layerManager.getActiveLayer();
        if (!layer) return;
        layer.restoreSnapshot(this._preSnapshot);
        layer.ctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);

        const ob = this._originalBounds;
        const nb = this._bounds;

        layer.ctx.drawImage(
            this._contentCanvas,
            ob.x, ob.y, ob.width, ob.height,
            nb.x, nb.y, nb.width, nb.height
        );
        this.eventBus.emit('canvas:needs-repaint');
    }

    _drawHandles() {
        this.canvasManager.clearOverlay();
        const ctx = this.canvasManager.overlayCtx;
        const b = this._bounds;

        ctx.strokeStyle = '#2680eb';
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x, b.y, b.width, b.height);

        const hs = 4;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#2680eb';
        const handles = [
            [b.x, b.y], [b.x + b.width, b.y],
            [b.x + b.width, b.y + b.height], [b.x, b.y + b.height],
            [b.x + b.width / 2, b.y], [b.x + b.width, b.y + b.height / 2],
            [b.x + b.width / 2, b.y + b.height], [b.x, b.y + b.height / 2],
        ];
        for (const [hx, hy] of handles) {
            ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
            ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
        }
        this.eventBus.emit('canvas:needs-repaint');
    }

    _applyTransform() {
        if (!this._active) return;
        this._renderPreview();
        this.canvasManager.clearOverlay();
        this._active = false;

        const layer = this.layerManager.getActiveLayer();
        this.eventBus.emit('history:push', {
            label: 'Transform',
            snapshots: [{ layerId: layer.id, imageData: this._preSnapshot }]
        });
        this.eventBus.emit('canvas:needs-repaint');
        this._cleanup();
    }

    _cancelTransform() {
        if (!this._active) return;
        const layer = this.layerManager.getActiveLayer();
        if (layer) layer.restoreSnapshot(this._preSnapshot);
        this.canvasManager.clearOverlay();
        this._active = false;
        this.eventBus.emit('canvas:needs-repaint');
        this._cleanup();
    }

    _cleanup() {
        this._preSnapshot = null;
        this._contentCanvas = null;
        this._bounds = null;
        this._dragType = null;
        this._dragStart = null;
        this._originalBounds = null;
    }

    getProperties() { return []; }
}
