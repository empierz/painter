import { el, clearChildren } from '../utils/DOMUtils.js';

export class MenuBar {
    constructor(containerEl, eventBus) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this._openMenu = null;
        this._render();

        document.addEventListener('click', (e) => {
            if (!this.container.contains(e.target)) this._closeAll();
        });
    }

    _render() {
        const menus = [
            {
                label: 'File', items: [
                    { label: 'New', shortcut: 'Ctrl+N', action: () => this.eventBus.emit('project:new') },
                    { label: 'Open Image...', shortcut: 'Ctrl+O', action: () => this.eventBus.emit('project:open') },
                    { label: 'Open Project...', action: () => this.eventBus.emit('project:open-project') },
                    { separator: true },
                    { label: 'Save Project', shortcut: 'Ctrl+S', action: () => this.eventBus.emit('project:save') },
                    { label: 'Export...', shortcut: 'Ctrl+Shift+E', action: () => this.eventBus.emit('dialog:export') },
                ]
            },
            {
                label: 'Edit', items: [
                    { label: 'Undo', shortcut: 'Ctrl+Z', action: () => this.eventBus.emit('history:undo') },
                    { label: 'Redo', shortcut: 'Ctrl+Shift+Z', action: () => this.eventBus.emit('history:redo') },
                    { separator: true },
                    { label: 'Cut', shortcut: 'Ctrl+X', action: () => this.eventBus.emit('clipboard:cut') },
                    { label: 'Copy', shortcut: 'Ctrl+C', action: () => this.eventBus.emit('clipboard:copy') },
                    { label: 'Paste', shortcut: 'Ctrl+V', action: () => this.eventBus.emit('clipboard:paste') },
                    { label: 'Clear', shortcut: 'Del', action: () => this.eventBus.emit('edit:clear') },
                    { separator: true },
                    { label: 'Free Transform', shortcut: 'Ctrl+T', action: () => this.eventBus.emit('transform:activate') },
                ]
            },
            {
                label: 'Select', items: [
                    { label: 'Select All', shortcut: 'Ctrl+A', action: () => this.eventBus.emit('selection:select-all') },
                    { label: 'Deselect', shortcut: 'Ctrl+D', action: () => this.eventBus.emit('selection:deselect') },
                    { label: 'Inverse', shortcut: 'Ctrl+Shift+I', action: () => this.eventBus.emit('selection:invert') },
                ]
            },
            {
                label: 'Image', items: [
                    { label: 'Flatten Image', action: () => this.eventBus.emit('image:flatten') },
                ]
            },
            {
                label: 'Filter', items: [
                    { label: 'Gaussian Blur...', action: () => this.eventBus.emit('filter:blur') },
                    { label: 'Sharpen...', action: () => this.eventBus.emit('filter:sharpen') },
                    { separator: true },
                    { label: 'Brightness/Contrast...', action: () => this.eventBus.emit('filter:brightness-contrast') },
                    { label: 'Hue/Saturation...', action: () => this.eventBus.emit('filter:hue-saturation') },
                    { separator: true },
                    { label: 'Invert', action: () => this.eventBus.emit('filter:invert') },
                    { label: 'Grayscale', action: () => this.eventBus.emit('filter:grayscale') },
                ]
            },
            {
                label: 'View', items: [
                    { label: 'Zoom In', shortcut: '+', action: () => this.eventBus.emit('canvas:zoom-in') },
                    { label: 'Zoom Out', shortcut: '-', action: () => this.eventBus.emit('canvas:zoom-out') },
                    { label: 'Fit to Screen', shortcut: 'Ctrl+0', action: () => this.eventBus.emit('canvas:zoom-fit') },
                    { label: 'Actual Size', shortcut: 'Ctrl+1', action: () => this.eventBus.emit('canvas:zoom-100') },
                ]
            },
        ];

        for (const menu of menus) {
            const menuEl = el('div', { className: 'menu-item' }, menu.label);
            const dropdown = el('div', { className: 'menu-dropdown hidden' });

            for (const item of menu.items) {
                if (item.separator) {
                    dropdown.appendChild(el('div', { className: 'menu-separator' }));
                    continue;
                }
                const itemEl = el('div', { className: 'menu-dropdown-item' }, [
                    el('span', {}, item.label),
                    item.shortcut ? el('span', { className: 'shortcut' }, item.shortcut) : null
                ].filter(Boolean));
                itemEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    item.action();
                    this._closeAll();
                });
                dropdown.appendChild(itemEl);
            }

            menuEl.appendChild(dropdown);
            menuEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this._openMenu === dropdown) {
                    this._closeAll();
                } else {
                    this._closeAll();
                    dropdown.classList.remove('hidden');
                    menuEl.classList.add('open');
                    this._openMenu = dropdown;
                }
            });

            menuEl.addEventListener('mouseenter', () => {
                if (this._openMenu && this._openMenu !== dropdown) {
                    this._closeAll();
                    dropdown.classList.remove('hidden');
                    menuEl.classList.add('open');
                    this._openMenu = dropdown;
                }
            });

            this.container.appendChild(menuEl);
        }
    }

    _closeAll() {
        this.container.querySelectorAll('.menu-dropdown').forEach(d => d.classList.add('hidden'));
        this.container.querySelectorAll('.menu-item').forEach(m => m.classList.remove('open'));
        this._openMenu = null;
    }
}
