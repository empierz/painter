import { el } from '../utils/DOMUtils.js';

export class Toolbar {
    constructor(containerEl, eventBus, toolManager) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this.toolManager = toolManager;
        this._buttons = new Map();
        this._render();

        eventBus.on('tool:activated', ({ toolId }) => this._updateActive(toolId));
    }

    _render() {
        const tools = this.toolManager.getAllTools();
        for (const tool of tools) {
            const btn = el('button', {
                className: 'tool-btn',
                title: `${tool.name} (${tool.shortcut?.toUpperCase() || ''})`,
                onClick: () => this.toolManager.activate(tool.id)
            }, [
                el('span', {}, tool.icon),
                el('span', { className: 'shortcut-hint' }, tool.shortcut?.toUpperCase() || '')
            ]);
            this._buttons.set(tool.id, btn);
            this.container.appendChild(btn);
        }
        this._updateActive(this.toolManager.activeToolId);
    }

    _updateActive(toolId) {
        for (const [id, btn] of this._buttons) {
            btn.classList.toggle('active', id === toolId);
        }
    }
}
