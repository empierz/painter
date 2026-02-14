import { Tool } from './Tool.js';
import { rgbToHex } from '../utils/ColorUtils.js';

export class EyedropperTool extends Tool {
    constructor(eventBus, canvasManager) {
        super('eyedropper', 'Eyedropper', '💉', 'crosshair', 'i', eventBus);
        this.canvasManager = canvasManager;
    }

    onPointerDown(x, y, e) {
        this._pickColor(x, y);
    }

    onPointerMove(x, y, e) {
        if (e.buttons > 0) {
            this._pickColor(x, y);
        }
    }

    _pickColor(x, y) {
        const px = Math.floor(x);
        const py = Math.floor(y);
        const cm = this.canvasManager;
        if (px < 0 || py < 0 || px >= cm.docWidth || py >= cm.docHeight) return;
        const data = cm.compositeCtx.getImageData(px, py, 1, 1).data;
        const hex = rgbToHex(data[0], data[1], data[2]);
        this.eventBus.emit('color:foreground-changed', { color: hex });
    }

    getProperties() {
        return [];
    }
}
