import { Tool } from './Tool.js';

export class MagicWandTool extends Tool {
    constructor(eventBus, selectionManager, canvasManager) {
        super('magic-wand', 'Magic Wand', '✨', 'crosshair', 'w', eventBus);
        this.selectionManager = selectionManager;
        this.canvasManager = canvasManager;
        this.tolerance = 32;
    }

    onPointerDown(x, y, e) {
        const px = Math.floor(x);
        const py = Math.floor(y);
        const cm = this.canvasManager;
        if (px < 0 || py < 0 || px >= cm.docWidth || py >= cm.docHeight) return;

        const imageData = cm.compositeCtx.getImageData(0, 0, cm.docWidth, cm.docHeight);
        this.selectionManager.selectByFloodFill(imageData, px, py, this.tolerance);
    }

    getProperties() {
        return [
            { type: 'slider', label: 'Tolerance', key: 'tolerance', value: this.tolerance, min: 0, max: 255, step: 1 }
        ];
    }
}
