import { el } from '../utils/DOMUtils.js';
import { hsvToRgb, rgbToHsv, rgbToHex, hexToRgb } from '../utils/ColorUtils.js';

export class ColorPanel {
    constructor(containerEl, eventBus) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this._body = this.container.querySelector('.panel-body');

        this.foreground = '#000000';
        this.background = '#ffffff';
        this._hue = 0;
        this._sat = 0;
        this._val = 0;
        this._isDraggingSV = false;
        this._isDraggingHue = false;

        this._build();
        this._drawHueBar();
        this._drawSVCanvas();
        this._updateSwatches();

        eventBus.on('color:foreground-changed', ({ color }) => {
            if (color === this.foreground) return;
            this.foreground = color;
            const [r, g, b] = hexToRgb(color);
            const [h, s, v] = rgbToHsv(r, g, b);
            this._hue = h;
            this._sat = s;
            this._val = v;
            this._drawSVCanvas();
            this._updateInputs();
            this._updateSwatches();
        });
    }

    _build() {
        // SV canvas
        this._svCanvas = el('canvas', { className: 'sv-canvas', width: '240', height: '240' });
        this._svCtx = this._svCanvas.getContext('2d');

        this._svCanvas.addEventListener('pointerdown', (e) => {
            this._isDraggingSV = true;
            this._svCanvas.setPointerCapture(e.pointerId);
            this._pickSV(e);
        });
        this._svCanvas.addEventListener('pointermove', (e) => {
            if (this._isDraggingSV) this._pickSV(e);
        });
        this._svCanvas.addEventListener('pointerup', () => { this._isDraggingSV = false; });

        // Hue bar
        this._hueCanvas = el('canvas', { className: 'hue-bar', width: '240', height: '16' });
        this._hueCtx = this._hueCanvas.getContext('2d');

        this._hueCanvas.addEventListener('pointerdown', (e) => {
            this._isDraggingHue = true;
            this._hueCanvas.setPointerCapture(e.pointerId);
            this._pickHue(e);
        });
        this._hueCanvas.addEventListener('pointermove', (e) => {
            if (this._isDraggingHue) this._pickHue(e);
        });
        this._hueCanvas.addEventListener('pointerup', () => { this._isDraggingHue = false; });

        // RGB inputs
        this._rInput = this._createColorInput('R');
        this._gInput = this._createColorInput('G');
        this._bInput = this._createColorInput('B');

        const colorInputs = el('div', { className: 'color-inputs' }, [
            this._rInput.wrapper, this._gInput.wrapper, this._bInput.wrapper
        ]);

        // Hex input
        this._hexInput = el('input', { value: '#000000', maxlength: '7' });
        this._hexInput.addEventListener('change', () => {
            let hex = this._hexInput.value.trim();
            if (!hex.startsWith('#')) hex = '#' + hex;
            if (/^#[0-9a-f]{6}$/i.test(hex)) {
                this.foreground = hex;
                const [r, g, b] = hexToRgb(hex);
                const [h, s, v] = rgbToHsv(r, g, b);
                this._hue = h; this._sat = s; this._val = v;
                this._drawSVCanvas();
                this._updateInputs();
                this._updateSwatches();
                this.eventBus.emit('color:foreground-changed', { color: hex });
            }
        });
        const hexRow = el('div', { className: 'hex-input' }, [
            el('label', {}, '#'),
            this._hexInput
        ]);

        // Swatches
        this._fgSwatch = el('div', { className: 'swatch foreground' });
        this._bgSwatch = el('div', { className: 'swatch background' });
        const swapBtn = el('span', { className: 'swatch-swap', onClick: () => this._swap() }, '⇄');
        const pair = el('div', { className: 'swatch-pair' }, [this._fgSwatch, this._bgSwatch, swapBtn]);

        const resetBtn = el('button', {
            className: 'btn',
            style: { fontSize: '10px', padding: '2px 6px' },
            onClick: () => this._resetColors()
        }, 'D');

        const swatches = el('div', { className: 'color-swatches' }, [pair, resetBtn]);

        this._body.append(this._svCanvas, this._hueCanvas, colorInputs, hexRow, swatches);
    }

    _createColorInput(label) {
        const input = el('input', { type: 'number', min: '0', max: '255', value: '0' });
        input.addEventListener('change', () => {
            const r = parseInt(this._rInput.input.value) || 0;
            const g = parseInt(this._gInput.input.value) || 0;
            const b = parseInt(this._bInput.input.value) || 0;
            const hex = rgbToHex(r, g, b);
            this.foreground = hex;
            const [h, s, v] = rgbToHsv(r, g, b);
            this._hue = h; this._sat = s; this._val = v;
            this._drawSVCanvas();
            this._updateSwatches();
            this._hexInput.value = hex;
            this.eventBus.emit('color:foreground-changed', { color: hex });
        });
        const wrapper = el('div', { className: 'color-field' }, [
            input, el('label', {}, label)
        ]);
        return { wrapper, input };
    }

    _drawHueBar() {
        const ctx = this._hueCtx;
        const w = 240, h = 16;
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        for (let i = 0; i <= 6; i++) {
            const [r, g, b] = hsvToRgb(i * 60, 1, 1);
            grad.addColorStop(i / 6, `rgb(${r},${g},${b})`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }

    _drawSVCanvas() {
        const ctx = this._svCtx;
        const w = 240, h = 240;
        const [hr, hg, hb] = hsvToRgb(this._hue, 1, 1);

        // Fill with hue color
        ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
        ctx.fillRect(0, 0, w, h);

        // White gradient (left to right)
        const whiteGrad = ctx.createLinearGradient(0, 0, w, 0);
        whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
        whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = whiteGrad;
        ctx.fillRect(0, 0, w, h);

        // Black gradient (top to bottom)
        const blackGrad = ctx.createLinearGradient(0, 0, 0, h);
        blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
        blackGrad.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.fillStyle = blackGrad;
        ctx.fillRect(0, 0, w, h);

        // Indicator
        const ix = this._sat * w;
        const iy = (1 - this._val) * h;
        ctx.strokeStyle = this._val > 0.5 ? '#000' : '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ix, iy, 5, 0, Math.PI * 2);
        ctx.stroke();
    }

    _pickSV(e) {
        const rect = this._svCanvas.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        this._sat = x;
        this._val = 1 - y;
        this._applyColor();
    }

    _pickHue(e) {
        const rect = this._hueCanvas.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        this._hue = x * 360;
        this._applyColor();
    }

    _applyColor() {
        const [r, g, b] = hsvToRgb(this._hue, this._sat, this._val);
        const hex = rgbToHex(r, g, b);
        this.foreground = hex;
        this._drawSVCanvas();
        this._updateInputs();
        this._updateSwatches();
        this.eventBus.emit('color:foreground-changed', { color: hex });
    }

    _updateInputs() {
        const [r, g, b] = hexToRgb(this.foreground);
        this._rInput.input.value = r;
        this._gInput.input.value = g;
        this._bInput.input.value = b;
        this._hexInput.value = this.foreground;
    }

    _updateSwatches() {
        this._fgSwatch.style.background = this.foreground;
        this._bgSwatch.style.background = this.background;
    }

    _swap() {
        [this.foreground, this.background] = [this.background, this.foreground];
        const [r, g, b] = hexToRgb(this.foreground);
        const [h, s, v] = rgbToHsv(r, g, b);
        this._hue = h; this._sat = s; this._val = v;
        this._drawSVCanvas();
        this._updateInputs();
        this._updateSwatches();
        this.eventBus.emit('color:foreground-changed', { color: this.foreground });
    }

    _resetColors() {
        this.foreground = '#000000';
        this.background = '#ffffff';
        this._hue = 0; this._sat = 0; this._val = 0;
        this._drawSVCanvas();
        this._updateInputs();
        this._updateSwatches();
        this.eventBus.emit('color:foreground-changed', { color: this.foreground });
    }
}
