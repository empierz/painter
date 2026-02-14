import { Layer } from './Layer.js';

export class LayerManager {
    constructor(docWidth, docHeight, eventBus) {
        this.layers = [];
        this.activeLayerId = null;
        this.docWidth = docWidth;
        this.docHeight = docHeight;
        this.eventBus = eventBus;
        this._nextId = 0;
    }

    createLayer(name) {
        const id = `layer-${this._nextId++}`;
        const layer = new Layer(id, this.docWidth, this.docHeight, name || `Layer ${this._nextId}`);
        this.layers.push(layer);
        this.activeLayerId = id;
        this.eventBus.emit('layer:created', { layer });
        this.eventBus.emit('layer:active-changed', { layerId: id });
        this.eventBus.emit('canvas:needs-repaint');
        return layer;
    }

    getActiveLayer() {
        return this.layers.find(l => l.id === this.activeLayerId) || null;
    }

    getLayer(id) {
        return this.layers.find(l => l.id === id) || null;
    }

    setActiveLayer(id) {
        if (this.layers.find(l => l.id === id)) {
            this.activeLayerId = id;
            this.eventBus.emit('layer:active-changed', { layerId: id });
        }
    }

    compositeTo(targetCtx) {
        for (const layer of this.layers) {
            if (!layer.visible) continue;
            targetCtx.globalAlpha = layer.opacity;
            targetCtx.globalCompositeOperation = layer.blendMode;
            targetCtx.drawImage(layer.canvas, 0, 0);
        }
        targetCtx.globalAlpha = 1.0;
        targetCtx.globalCompositeOperation = 'source-over';
    }

    reorderLayer(fromIndex, toIndex) {
        if (fromIndex === toIndex) return;
        const [layer] = this.layers.splice(fromIndex, 1);
        this.layers.splice(toIndex, 0, layer);
        this.eventBus.emit('layer:reordered', { layers: this.layers });
        this.eventBus.emit('canvas:needs-repaint');
    }

    moveLayerUp(layerId) {
        const idx = this.layers.findIndex(l => l.id === layerId);
        if (idx < this.layers.length - 1) {
            this.reorderLayer(idx, idx + 1);
        }
    }

    moveLayerDown(layerId) {
        const idx = this.layers.findIndex(l => l.id === layerId);
        if (idx > 0) {
            this.reorderLayer(idx, idx - 1);
        }
    }

    deleteLayer(layerId) {
        if (this.layers.length <= 1) return;
        const idx = this.layers.findIndex(l => l.id === layerId);
        if (idx === -1) return;
        this.layers.splice(idx, 1);
        if (this.activeLayerId === layerId) {
            this.activeLayerId = this.layers[Math.min(idx, this.layers.length - 1)].id;
            this.eventBus.emit('layer:active-changed', { layerId: this.activeLayerId });
        }
        this.eventBus.emit('layer:deleted', { layerId });
        this.eventBus.emit('canvas:needs-repaint');
    }

    duplicateLayer(layerId) {
        const src = this.layers.find(l => l.id === layerId);
        if (!src) return null;
        const idx = this.layers.findIndex(l => l.id === layerId);
        const id = `layer-${this._nextId++}`;
        const dup = new Layer(id, this.docWidth, this.docHeight, src.name + ' Copy');
        dup.opacity = src.opacity;
        dup.blendMode = src.blendMode;
        dup.visible = src.visible;
        dup.ctx.drawImage(src.canvas, 0, 0);
        this.layers.splice(idx + 1, 0, dup);
        this.activeLayerId = id;
        this.eventBus.emit('layer:created', { layer: dup });
        this.eventBus.emit('layer:active-changed', { layerId: id });
        this.eventBus.emit('canvas:needs-repaint');
        return dup;
    }

    mergeDown(layerId) {
        const idx = this.layers.findIndex(l => l.id === layerId);
        if (idx <= 0) return;
        const upper = this.layers[idx];
        const lower = this.layers[idx - 1];
        lower.ctx.globalAlpha = upper.opacity;
        lower.ctx.globalCompositeOperation = upper.blendMode;
        lower.ctx.drawImage(upper.canvas, 0, 0);
        lower.ctx.globalAlpha = 1.0;
        lower.ctx.globalCompositeOperation = 'source-over';
        this.layers.splice(idx, 1);
        this.activeLayerId = lower.id;
        this.eventBus.emit('layer:deleted', { layerId });
        this.eventBus.emit('layer:active-changed', { layerId: lower.id });
        this.eventBus.emit('canvas:needs-repaint');
    }

    flattenAll() {
        const id = `layer-${this._nextId++}`;
        const result = new Layer(id, this.docWidth, this.docHeight, 'Background');
        this.compositeTo(result.ctx);
        this.layers = [result];
        this.activeLayerId = result.id;
        this.eventBus.emit('layer:list-changed', { layers: this.layers });
        this.eventBus.emit('layer:active-changed', { layerId: result.id });
        this.eventBus.emit('canvas:needs-repaint');
        return result;
    }

    renameLayer(layerId, newName) {
        const layer = this.getLayer(layerId);
        if (layer) {
            layer.name = newName;
            this.eventBus.emit('layer:renamed', { layerId, name: newName });
        }
    }

    toggleVisibility(layerId) {
        const layer = this.getLayer(layerId);
        if (layer) {
            layer.visible = !layer.visible;
            this.eventBus.emit('layer:visibility-changed', { layerId, visible: layer.visible });
            this.eventBus.emit('canvas:needs-repaint');
        }
    }

    setOpacity(layerId, opacity) {
        const layer = this.getLayer(layerId);
        if (layer) {
            layer.opacity = opacity;
            this.eventBus.emit('canvas:needs-repaint');
        }
    }

    setBlendMode(layerId, mode) {
        const layer = this.getLayer(layerId);
        if (layer) {
            layer.blendMode = mode;
            this.eventBus.emit('canvas:needs-repaint');
        }
    }

    resizeAll(newWidth, newHeight) {
        this.docWidth = newWidth;
        this.docHeight = newHeight;
        for (const layer of this.layers) {
            layer.resize(newWidth, newHeight);
        }
        this.eventBus.emit('canvas:needs-repaint');
    }

    toJSON() {
        return {
            layers: this.layers.map(l => l.toJSON()),
            activeLayerId: this.activeLayerId
        };
    }

    async fromJSON(json) {
        this.layers = [];
        for (const lj of json.layers) {
            const layer = await Layer.fromJSON(lj, this.docWidth, this.docHeight);
            this.layers.push(layer);
        }
        this.activeLayerId = json.activeLayerId || this.layers[0]?.id;
        this.eventBus.emit('layer:list-changed', { layers: this.layers });
        this.eventBus.emit('layer:active-changed', { layerId: this.activeLayerId });
        this.eventBus.emit('canvas:needs-repaint');
    }
}
