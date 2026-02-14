import { el, clearChildren } from '../utils/DOMUtils.js';

export class DialogManager {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this._overlay = document.getElementById('dialog-overlay');
        this._overlay.addEventListener('click', (e) => {
            if (e.target === this._overlay) this.close();
        });

        eventBus.on('dialog:new-document', () => this.showNewDocument());
        eventBus.on('dialog:filter', (opts) => this.showFilterDialog(opts));
        eventBus.on('dialog:export', () => this.showExportDialog());
    }

    showNewDocument() {
        const dialog = this._createDialog('New Document');
        const widthInput = el('input', { type: 'number', value: '800', min: '1', max: '8192' });
        const heightInput = el('input', { type: 'number', value: '600', min: '1', max: '8192' });
        const bgSelect = el('select', {}, [
            el('option', { value: '#ffffff' }, 'White'),
            el('option', { value: 'transparent' }, 'Transparent'),
            el('option', { value: '#000000' }, 'Black'),
        ]);

        dialog.appendChild(this._field('Width', widthInput));
        dialog.appendChild(this._field('Height', heightInput));
        dialog.appendChild(this._field('Background', bgSelect));

        const buttons = el('div', { className: 'dialog-buttons' }, [
            el('button', { className: 'btn', onClick: () => this.close() }, 'Cancel'),
            el('button', { className: 'btn btn-primary', onClick: () => {
                const w = parseInt(widthInput.value) || 800;
                const h = parseInt(heightInput.value) || 600;
                this.eventBus.emit('project:create', { width: w, height: h, bgColor: bgSelect.value });
                this.close();
            }}, 'Create')
        ]);
        dialog.appendChild(buttons);
        this._show(dialog);
        widthInput.focus();
        widthInput.select();
    }

    showFilterDialog({ title, params, onApply }) {
        const dialog = this._createDialog(title);
        const values = {};
        const inputs = {};

        for (const param of params) {
            values[param.key] = param.value;
            const input = el('input', {
                type: 'range',
                min: String(param.min),
                max: String(param.max),
                step: String(param.step || 1),
                value: String(param.value)
            });
            const valDisplay = el('span', { className: 'prop-value' }, String(param.value));
            input.addEventListener('input', () => {
                values[param.key] = parseFloat(input.value);
                valDisplay.textContent = String(Math.round(values[param.key] * 100) / 100);
            });

            const field = el('div', { className: 'dialog-field' }, [
                el('label', {}, param.label),
                input,
                valDisplay
            ]);
            inputs[param.key] = input;
            dialog.appendChild(field);
        }

        const buttons = el('div', { className: 'dialog-buttons' }, [
            el('button', { className: 'btn', onClick: () => this.close() }, 'Cancel'),
            el('button', { className: 'btn btn-primary', onClick: () => {
                onApply(values);
                this.close();
            }}, 'Apply')
        ]);
        dialog.appendChild(buttons);
        this._show(dialog);
    }

    showExportDialog() {
        const dialog = this._createDialog('Export Image');
        const formatSelect = el('select', {}, [
            el('option', { value: 'image/png' }, 'PNG'),
            el('option', { value: 'image/jpeg' }, 'JPEG'),
            el('option', { value: 'image/webp' }, 'WebP'),
        ]);
        const qualityInput = el('input', { type: 'range', min: '0.1', max: '1', step: '0.05', value: '0.92' });
        const qualityVal = el('span', { className: 'prop-value' }, '92');
        qualityInput.addEventListener('input', () => {
            qualityVal.textContent = Math.round(parseFloat(qualityInput.value) * 100);
        });

        dialog.appendChild(this._field('Format', formatSelect));
        dialog.appendChild(el('div', { className: 'dialog-field' }, [
            el('label', {}, 'Quality'),
            qualityInput,
            qualityVal
        ]));

        const buttons = el('div', { className: 'dialog-buttons' }, [
            el('button', { className: 'btn', onClick: () => this.close() }, 'Cancel'),
            el('button', { className: 'btn btn-primary', onClick: () => {
                this.eventBus.emit('project:export-image', {
                    format: formatSelect.value,
                    quality: parseFloat(qualityInput.value)
                });
                this.close();
            }}, 'Export')
        ]);
        dialog.appendChild(buttons);
        this._show(dialog);
    }

    _createDialog(title) {
        const dialog = el('div', { className: 'dialog' });
        dialog.appendChild(el('div', { className: 'dialog-title' }, title));
        return dialog;
    }

    _field(label, inputEl) {
        return el('div', { className: 'dialog-field' }, [
            el('label', {}, label),
            inputEl
        ]);
    }

    _show(dialog) {
        clearChildren(this._overlay);
        this._overlay.appendChild(dialog);
        this._overlay.classList.remove('hidden');
    }

    close() {
        this._overlay.classList.add('hidden');
        clearChildren(this._overlay);
    }
}
