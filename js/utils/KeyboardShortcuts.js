export class KeyboardShortcuts {
    constructor(eventBus, toolManager) {
        this.eventBus = eventBus;
        this.toolManager = toolManager;
        this._bindings = new Map();
        this._setupDefaults();
        this._listen();
    }

    _setupDefaults() {
        this.bind('ctrl+z', () => this.eventBus.emit('history:undo'));
        this.bind('ctrl+shift+z', () => this.eventBus.emit('history:redo'));
        this.bind('meta+z', () => this.eventBus.emit('history:undo'));
        this.bind('meta+shift+z', () => this.eventBus.emit('history:redo'));
        this.bind('ctrl+a', () => this.eventBus.emit('selection:select-all'));
        this.bind('meta+a', () => this.eventBus.emit('selection:select-all'));
        this.bind('ctrl+d', () => this.eventBus.emit('selection:deselect'));
        this.bind('meta+d', () => this.eventBus.emit('selection:deselect'));
        this.bind('ctrl+shift+i', () => this.eventBus.emit('selection:invert'));
        this.bind('meta+shift+i', () => this.eventBus.emit('selection:invert'));
        this.bind('ctrl+c', () => this.eventBus.emit('clipboard:copy'));
        this.bind('meta+c', () => this.eventBus.emit('clipboard:copy'));
        this.bind('ctrl+v', () => this.eventBus.emit('clipboard:paste'));
        this.bind('meta+v', () => this.eventBus.emit('clipboard:paste'));
        this.bind('ctrl+x', () => this.eventBus.emit('clipboard:cut'));
        this.bind('meta+x', () => this.eventBus.emit('clipboard:cut'));
        this.bind('ctrl+n', () => this.eventBus.emit('project:new'));
        this.bind('meta+n', () => this.eventBus.emit('project:new'));
        this.bind('ctrl+o', () => this.eventBus.emit('project:open'));
        this.bind('meta+o', () => this.eventBus.emit('project:open'));
        this.bind('ctrl+s', () => this.eventBus.emit('project:save'));
        this.bind('meta+s', () => this.eventBus.emit('project:save'));
        this.bind('ctrl+shift+e', () => this.eventBus.emit('project:export'));
        this.bind('meta+shift+e', () => this.eventBus.emit('project:export'));
        this.bind('delete', () => this.eventBus.emit('edit:clear'));
        this.bind('backspace', () => this.eventBus.emit('edit:clear'));
        this.bind('x', () => this.eventBus.emit('color:swap'));
        this.bind('d', () => this.eventBus.emit('color:reset'));
        this.bind('[', () => this.eventBus.emit('tool:decrease-size'));
        this.bind(']', () => this.eventBus.emit('tool:increase-size'));
        this.bind('=', () => this.eventBus.emit('canvas:zoom-in'));
        this.bind('+', () => this.eventBus.emit('canvas:zoom-in'));
        this.bind('-', () => this.eventBus.emit('canvas:zoom-out'));
        this.bind('ctrl+0', () => this.eventBus.emit('canvas:zoom-fit'));
        this.bind('meta+0', () => this.eventBus.emit('canvas:zoom-fit'));
        this.bind('ctrl+1', () => this.eventBus.emit('canvas:zoom-100'));
        this.bind('meta+1', () => this.eventBus.emit('canvas:zoom-100'));
    }

    bind(combo, callback) {
        this._bindings.set(combo.toLowerCase(), callback);
    }

    _listen() {
        document.addEventListener('keydown', (e) => {
            // Skip if typing in an input
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

            const combo = this._eventToCombo(e);

            // Check combo bindings first
            if (this._bindings.has(combo)) {
                e.preventDefault();
                this._bindings.get(combo)();
                return;
            }

            // Single letter = tool shortcut
            if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
                // Skip certain keys that have bindings
                if (['x', 'd', '[', ']', '=', '+', '-'].includes(e.key)) return;
                if (this.toolManager.handleShortcut(e.key)) {
                    e.preventDefault();
                }
            }
        });
    }

    _eventToCombo(e) {
        const parts = [];
        if (e.ctrlKey) parts.push('ctrl');
        if (e.metaKey) parts.push('meta');
        if (e.altKey) parts.push('alt');
        if (e.shiftKey) parts.push('shift');
        let key = e.key.toLowerCase();
        if (key === ' ') key = 'space';
        if (!['control', 'meta', 'alt', 'shift'].includes(key)) {
            parts.push(key);
        }
        return parts.join('+');
    }
}
