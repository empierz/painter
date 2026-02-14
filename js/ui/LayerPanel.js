import { el, clearChildren } from '../utils/DOMUtils.js';

const BLEND_MODES = [
    { value: 'source-over', label: 'Normal' },
    { value: 'multiply', label: 'Multiply' },
    { value: 'screen', label: 'Screen' },
    { value: 'overlay', label: 'Overlay' },
    { value: 'darken', label: 'Darken' },
    { value: 'lighten', label: 'Lighten' },
    { value: 'color-dodge', label: 'Color Dodge' },
    { value: 'color-burn', label: 'Color Burn' },
    { value: 'hard-light', label: 'Hard Light' },
    { value: 'soft-light', label: 'Soft Light' },
    { value: 'difference', label: 'Difference' },
    { value: 'exclusion', label: 'Exclusion' },
    { value: 'hue', label: 'Hue' },
    { value: 'saturation', label: 'Saturation' },
    { value: 'color', label: 'Color' },
    { value: 'luminosity', label: 'Luminosity' },
];

export class LayerPanel {
    constructor(containerEl, eventBus, layerManager) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this.layerManager = layerManager;
        this._body = this.container.querySelector('.panel-body');
        this._dragSourceIdx = -1;

        this._setupControls();
        this._render();

        eventBus.on('layer:created', () => this._render());
        eventBus.on('layer:deleted', () => this._render());
        eventBus.on('layer:active-changed', () => this._render());
        eventBus.on('layer:reordered', () => this._render());
        eventBus.on('layer:list-changed', () => this._render());
        eventBus.on('layer:visibility-changed', () => this._render());
        eventBus.on('layer:renamed', () => this._render());
        eventBus.on('canvas:needs-repaint', () => this._updateThumbnails());
    }

    _setupControls() {
        // Blend mode + opacity controls at top of panel body
        this._controlsEl = el('div', { className: 'layer-controls' });
        this._blendSelect = el('select');
        for (const mode of BLEND_MODES) {
            this._blendSelect.appendChild(el('option', { value: mode.value }, mode.label));
        }
        this._blendSelect.addEventListener('change', () => {
            const active = this.layerManager.getActiveLayer();
            if (active) this.layerManager.setBlendMode(active.id, this._blendSelect.value);
        });

        this._opacitySlider = el('input', { type: 'range', min: '0', max: '1', step: '0.01', value: '1' });
        this._opacityLabel = el('label', {}, 'Opacity: 100%');
        this._opacitySlider.addEventListener('input', () => {
            const active = this.layerManager.getActiveLayer();
            if (active) {
                this.layerManager.setOpacity(active.id, parseFloat(this._opacitySlider.value));
                this._opacityLabel.textContent = `Opacity: ${Math.round(this._opacitySlider.value * 100)}%`;
            }
        });

        this._controlsEl.append(this._blendSelect, this._opacityLabel, this._opacitySlider);

        // Action buttons
        this._actionsEl = el('div', { className: 'layer-actions' });
        const addBtn = el('button', { className: 'layer-action-btn', title: 'New Layer', onClick: () => this.layerManager.createLayer() }, '+');
        const delBtn = el('button', { className: 'layer-action-btn', title: 'Delete Layer', onClick: () => {
            const active = this.layerManager.getActiveLayer();
            if (active) this.layerManager.deleteLayer(active.id);
        }}, '🗑');
        const dupBtn = el('button', { className: 'layer-action-btn', title: 'Duplicate Layer', onClick: () => {
            const active = this.layerManager.getActiveLayer();
            if (active) this.layerManager.duplicateLayer(active.id);
        }}, '⧉');
        const mergeBtn = el('button', { className: 'layer-action-btn', title: 'Merge Down', onClick: () => {
            const active = this.layerManager.getActiveLayer();
            if (active) this.layerManager.mergeDown(active.id);
        }}, '⤓');
        this._actionsEl.append(addBtn, dupBtn, mergeBtn, delBtn);

        this._listEl = el('div', { className: 'layer-list' });
    }

    _render() {
        clearChildren(this._body);
        this._body.append(this._controlsEl, this._listEl, this._actionsEl);

        const active = this.layerManager.getActiveLayer();
        if (active) {
            this._blendSelect.value = active.blendMode;
            this._opacitySlider.value = active.opacity;
            this._opacityLabel.textContent = `Opacity: ${Math.round(active.opacity * 100)}%`;
        }

        clearChildren(this._listEl);
        // Render layers in reverse (top layer first in panel)
        const layers = [...this.layerManager.layers].reverse();
        for (const layer of layers) {
            const realIdx = this.layerManager.layers.indexOf(layer);
            const thumb = layer.getThumbnail(32);
            thumb.className = 'layer-thumbnail';

            const eyeIcon = layer.visible ? '👁' : '○';
            const visBtn = el('span', {
                className: `layer-visibility${layer.visible ? '' : ' hidden-layer'}`,
                onClick: (e) => { e.stopPropagation(); this.layerManager.toggleVisibility(layer.id); }
            }, eyeIcon);

            const nameEl = el('span', { className: 'layer-name' }, layer.name);
            nameEl.addEventListener('dblclick', (e) => {
                e.stopPropagation();
                this._startRename(nameEl, layer);
            });

            const item = el('div', {
                className: `layer-item${layer.id === this.layerManager.activeLayerId ? ' active' : ''}`,
                draggable: 'true',
                dataset: { index: String(realIdx), layerId: layer.id }
            }, [visBtn, thumb, nameEl]);

            item.addEventListener('click', () => this.layerManager.setActiveLayer(layer.id));
            item.addEventListener('dragstart', (e) => {
                this._dragSourceIdx = realIdx;
                e.dataTransfer.effectAllowed = 'move';
            });
            item.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                item.classList.add('drag-over');
            });
            item.addEventListener('dragleave', () => item.classList.remove('drag-over'));
            item.addEventListener('drop', (e) => {
                e.preventDefault();
                item.classList.remove('drag-over');
                const targetIdx = realIdx;
                if (this._dragSourceIdx !== targetIdx) {
                    this.layerManager.reorderLayer(this._dragSourceIdx, targetIdx);
                }
            });

            this._listEl.appendChild(item);
        }
    }

    _startRename(nameEl, layer) {
        const input = el('input', { value: layer.name });
        nameEl.textContent = '';
        nameEl.appendChild(input);
        input.focus();
        input.select();

        const finish = () => {
            const newName = input.value.trim() || layer.name;
            this.layerManager.renameLayer(layer.id, newName);
        };
        input.addEventListener('blur', finish);
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') input.blur();
            if (e.key === 'Escape') { input.value = layer.name; input.blur(); }
        });
    }

    _updateThumbnails() {
        const items = this._listEl.querySelectorAll('.layer-item');
        items.forEach(item => {
            const layerId = item.dataset.layerId;
            const layer = this.layerManager.getLayer(layerId);
            if (layer) {
                const oldThumb = item.querySelector('.layer-thumbnail');
                if (oldThumb) {
                    const newThumb = layer.getThumbnail(32);
                    newThumb.className = 'layer-thumbnail';
                    oldThumb.replaceWith(newThumb);
                }
            }
        });
    }
}
