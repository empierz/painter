import { Tool } from './Tool.js';

export class MoveTool extends Tool {
    constructor(eventBus, layerManager) {
        super('move', 'Move', '✥', 'move', 'v', eventBus);
        this.layerManager = layerManager;
        this._isMoving = false;
        this._startX = 0;
        this._startY = 0;
        this._preSnapshot = null;
        this._tempCanvas = null;
    }

    onPointerDown(x, y, e) {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        this._isMoving = true;
        this._startX = x;
        this._startY = y;
        this._preSnapshot = layer.getSnapshot();

        this._tempCanvas = document.createElement('canvas');
        this._tempCanvas.width = layer.canvas.width;
        this._tempCanvas.height = layer.canvas.height;
        this._tempCanvas.getContext('2d').drawImage(layer.canvas, 0, 0);
    }

    onPointerMove(x, y, e) {
        if (!this._isMoving) return;
        const layer = this.layerManager.getActiveLayer();
        if (!layer) return;

        const dx = Math.round(x - this._startX);
        const dy = Math.round(y - this._startY);

        layer.clear();
        layer.ctx.drawImage(this._tempCanvas, dx, dy);
        this.eventBus.emit('canvas:needs-repaint');
    }

    onPointerUp(x, y, e) {
        if (!this._isMoving) return;
        this._isMoving = false;

        const layer = this.layerManager.getActiveLayer();
        this.eventBus.emit('history:push', {
            label: 'Move',
            snapshots: [{ layerId: layer.id, imageData: this._preSnapshot }]
        });

        this._tempCanvas = null;
        this._preSnapshot = null;
    }

    getProperties() {
        return [];
    }
}
