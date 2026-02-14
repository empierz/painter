import { Tool } from './Tool.js';
import { hexToRgb } from '../utils/ColorUtils.js';

export class FillTool extends Tool {
    constructor(eventBus, layerManager) {
        super('fill', 'Paint Bucket', '🪣', 'crosshair', 'g', eventBus);
        this.layerManager = layerManager;
        this.tolerance = 32;
        this.color = '#000000';

        eventBus.on('color:foreground-changed', ({ color }) => {
            this.color = color;
        });
    }

    onPointerDown(x, y, e) {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;

        const px = Math.floor(x);
        const py = Math.floor(y);
        const w = layer.canvas.width;
        const h = layer.canvas.height;
        if (px < 0 || py < 0 || px >= w || py >= h) return;

        const preSnapshot = layer.getSnapshot();
        const imageData = layer.ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        const [fr, fg, fb] = hexToRgb(this.color);
        const idx = (py * w + px) * 4;
        const tr = data[idx], tg = data[idx + 1], tb = data[idx + 2], ta = data[idx + 3];

        // Don't fill if target matches fill color
        if (tr === fr && tg === fg && tb === fb && ta === 255) return;

        const tol = this.tolerance;
        const visited = new Uint8Array(w * h);
        const stack = [px, py];

        while (stack.length > 0) {
            const cy = stack.pop();
            const cx = stack.pop();
            if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue;
            const pi = cy * w + cx;
            if (visited[pi]) continue;
            visited[pi] = 1;

            const ci = pi * 4;
            if (Math.abs(data[ci] - tr) > tol || Math.abs(data[ci + 1] - tg) > tol ||
                Math.abs(data[ci + 2] - tb) > tol || Math.abs(data[ci + 3] - ta) > tol) {
                continue;
            }

            data[ci] = fr;
            data[ci + 1] = fg;
            data[ci + 2] = fb;
            data[ci + 3] = 255;

            stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
        }

        layer.ctx.putImageData(imageData, 0, 0);
        this.eventBus.emit('history:push', {
            label: 'Fill',
            snapshots: [{ layerId: layer.id, imageData: preSnapshot }]
        });
        this.eventBus.emit('canvas:needs-repaint');
    }

    getProperties() {
        return [
            { type: 'slider', label: 'Tolerance', key: 'tolerance', value: this.tolerance, min: 0, max: 255, step: 1 }
        ];
    }
}
