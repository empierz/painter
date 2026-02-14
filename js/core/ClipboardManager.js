export class ClipboardManager {
    constructor(eventBus, layerManager, selectionManager) {
        this.eventBus = eventBus;
        this.layerManager = layerManager;
        this.selectionManager = selectionManager;
        this._clipboard = null;

        eventBus.on('clipboard:copy', () => this.copy());
        eventBus.on('clipboard:cut', () => this.cut());
        eventBus.on('clipboard:paste', () => this.paste());
        eventBus.on('edit:clear', () => this.clearSelection());
    }

    copy() {
        const layer = this.layerManager.getActiveLayer();
        if (!layer) return;

        if (this.selectionManager.hasSelection()) {
            // Copy the selected region using the mask
            const w = this.layerManager.docWidth;
            const h = this.layerManager.docHeight;
            const temp = document.createElement('canvas');
            temp.width = w;
            temp.height = h;
            const ctx = temp.getContext('2d');
            ctx.drawImage(layer.canvas, 0, 0);
            ctx.globalCompositeOperation = 'destination-in';
            ctx.drawImage(this.selectionManager.maskCanvas, 0, 0);
            this._clipboard = ctx.getImageData(0, 0, w, h);
        } else {
            this._clipboard = layer.getSnapshot();
        }
    }

    cut() {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        this.copy();
        const preSnapshot = layer.getSnapshot();

        if (this.selectionManager.hasSelection()) {
            layer.ctx.save();
            layer.ctx.globalCompositeOperation = 'destination-out';
            layer.ctx.drawImage(this.selectionManager.maskCanvas, 0, 0);
            layer.ctx.restore();
        } else {
            layer.clear();
        }

        this.eventBus.emit('history:push', {
            label: 'Cut',
            snapshots: [{ layerId: layer.id, imageData: preSnapshot }]
        });
        this.eventBus.emit('canvas:needs-repaint');
    }

    paste() {
        if (!this._clipboard) return;

        const newLayer = this.layerManager.createLayer('Pasted Layer');
        newLayer.ctx.putImageData(this._clipboard, 0, 0);

        this.eventBus.emit('history:push', {
            label: 'Paste',
            snapshots: [{ layerId: newLayer.id, imageData: newLayer.getSnapshot() }]
        });
        this.eventBus.emit('canvas:needs-repaint');
    }

    clearSelection() {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        const preSnapshot = layer.getSnapshot();

        if (this.selectionManager.hasSelection()) {
            layer.ctx.save();
            layer.ctx.globalCompositeOperation = 'destination-out';
            layer.ctx.drawImage(this.selectionManager.maskCanvas, 0, 0);
            layer.ctx.restore();
        } else {
            layer.clear();
        }

        this.eventBus.emit('history:push', {
            label: 'Clear',
            snapshots: [{ layerId: layer.id, imageData: preSnapshot }]
        });
        this.eventBus.emit('canvas:needs-repaint');
    }
}
