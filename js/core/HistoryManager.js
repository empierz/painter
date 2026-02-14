export class HistoryManager {
    constructor(eventBus, layerManager, maxEntries = 50) {
        this.eventBus = eventBus;
        this.layerManager = layerManager;
        this.maxEntries = maxEntries;
        this.stack = [];
        this.pointer = -1;

        eventBus.on('history:push', (entry) => this.push(entry));
        eventBus.on('history:undo', () => this.undo());
        eventBus.on('history:redo', () => this.redo());
        eventBus.on('history:jump-to', ({ index }) => this.jumpTo(index));
    }

    push(entry) {
        // Discard future if we branched
        if (this.pointer < this.stack.length - 1) {
            this.stack = this.stack.slice(0, this.pointer + 1);
        }

        this.stack.push({
            label: entry.label,
            timestamp: Date.now(),
            snapshots: entry.snapshots
        });

        this.pointer = this.stack.length - 1;

        if (this.stack.length > this.maxEntries) {
            this.stack.shift();
            this.pointer--;
        }

        this._emitState();
    }

    undo() {
        if (this.pointer < 0) return;

        const entry = this.stack[this.pointer];
        const currentSnapshots = entry.snapshots.map(snap => {
            const layer = this.layerManager.getLayer(snap.layerId);
            if (!layer) return snap;
            const current = layer.getSnapshot();
            layer.restoreSnapshot(snap.imageData);
            return { layerId: snap.layerId, imageData: current };
        });

        entry.snapshots = currentSnapshots;
        this.pointer--;
        this._emitState();
        this.eventBus.emit('canvas:needs-repaint');
    }

    redo() {
        if (this.pointer >= this.stack.length - 1) return;

        this.pointer++;
        const entry = this.stack[this.pointer];
        const currentSnapshots = entry.snapshots.map(snap => {
            const layer = this.layerManager.getLayer(snap.layerId);
            if (!layer) return snap;
            const current = layer.getSnapshot();
            layer.restoreSnapshot(snap.imageData);
            return { layerId: snap.layerId, imageData: current };
        });

        entry.snapshots = currentSnapshots;
        this._emitState();
        this.eventBus.emit('canvas:needs-repaint');
    }

    jumpTo(targetIndex) {
        if (targetIndex === this.pointer) return;

        if (targetIndex < this.pointer) {
            while (this.pointer > targetIndex) this.undo();
        } else {
            while (this.pointer < targetIndex) this.redo();
        }
    }

    _emitState() {
        this.eventBus.emit('history:state-changed', {
            canUndo: this.pointer >= 0,
            canRedo: this.pointer < this.stack.length - 1,
            entries: this.stack.map((e, i) => ({
                label: e.label,
                isCurrent: i === this.pointer
            }))
        });
    }
}
