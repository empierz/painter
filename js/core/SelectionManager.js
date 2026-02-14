export class SelectionManager {
    constructor(docWidth, docHeight, eventBus) {
        this.docWidth = docWidth;
        this.docHeight = docHeight;
        this.eventBus = eventBus;

        this.maskCanvas = document.createElement('canvas');
        this.maskCanvas.width = docWidth;
        this.maskCanvas.height = docHeight;
        this.maskCtx = this.maskCanvas.getContext('2d');

        this.active = false;
        this._antOffset = 0;
        this._antAnimId = null;
        this._contourPath = null;

        eventBus.on('selection:select-all', () => this.selectAll());
        eventBus.on('selection:deselect', () => this.deselect());
        eventBus.on('selection:invert', () => this.invertSelection());
    }

    selectRect(x, y, w, h) {
        this.clear();
        x = Math.round(x); y = Math.round(y);
        w = Math.round(w); h = Math.round(h);
        this.maskCtx.fillStyle = 'white';
        this.maskCtx.fillRect(x, y, w, h);
        this._activate();
    }

    selectEllipse(cx, cy, rx, ry) {
        this.clear();
        this.maskCtx.fillStyle = 'white';
        this.maskCtx.beginPath();
        this.maskCtx.ellipse(Math.round(cx), Math.round(cy), Math.round(rx), Math.round(ry), 0, 0, Math.PI * 2);
        this.maskCtx.fill();
        this._activate();
    }

    selectLasso(points) {
        if (points.length < 3) return;
        this.clear();
        this.maskCtx.fillStyle = 'white';
        this.maskCtx.beginPath();
        this.maskCtx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) {
            this.maskCtx.lineTo(points[i][0], points[i][1]);
        }
        this.maskCtx.closePath();
        this.maskCtx.fill();
        this._activate();
    }

    selectByFloodFill(sourceImageData, startX, startY, tolerance) {
        this.clear();
        const w = sourceImageData.width;
        const h = sourceImageData.height;
        const src = sourceImageData.data;
        const output = new ImageData(w, h);
        const out = output.data;

        const idx = (startY * w + startX) * 4;
        const tr = src[idx], tg = src[idx + 1], tb = src[idx + 2], ta = src[idx + 3];
        const visited = new Uint8Array(w * h);
        const stack = [startX, startY];

        while (stack.length > 0) {
            const cy = stack.pop();
            const cx = stack.pop();
            if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue;
            const pi = cy * w + cx;
            if (visited[pi]) continue;
            visited[pi] = 1;

            const ci = pi * 4;
            if (Math.abs(src[ci] - tr) > tolerance || Math.abs(src[ci + 1] - tg) > tolerance ||
                Math.abs(src[ci + 2] - tb) > tolerance || Math.abs(src[ci + 3] - ta) > tolerance) {
                continue;
            }

            out[ci] = out[ci + 1] = out[ci + 2] = out[ci + 3] = 255;
            stack.push(cx + 1, cy, cx - 1, cy, cx, cy + 1, cx, cy - 1);
        }

        this.maskCtx.putImageData(output, 0, 0);
        this._activate();
    }

    selectAll() {
        this.maskCtx.fillStyle = 'white';
        this.maskCtx.fillRect(0, 0, this.docWidth, this.docHeight);
        this._activate();
    }

    invertSelection() {
        if (!this.active) return;
        const imgData = this.maskCtx.getImageData(0, 0, this.docWidth, this.docHeight);
        const data = imgData.data;
        for (let i = 0; i < data.length; i += 4) {
            data[i] = 255 - data[i];
            data[i + 1] = 255 - data[i + 1];
            data[i + 2] = 255 - data[i + 2];
            data[i + 3] = 255;
        }
        this.maskCtx.putImageData(imgData, 0, 0);
        this._buildContour();
        this.eventBus.emit('selection:changed', { hasSelection: true });
        this.eventBus.emit('canvas:needs-repaint');
    }

    deselect() {
        this.clear();
        this.active = false;
        this._stopMarchingAnts();
        this._contourPath = null;
        this.eventBus.emit('selection:changed', { hasSelection: false });
        this.eventBus.emit('canvas:needs-repaint');
    }

    clear() {
        this.maskCtx.clearRect(0, 0, this.docWidth, this.docHeight);
        this._contourPath = null;
    }

    hasSelection() {
        return this.active;
    }

    _activate() {
        this.active = true;
        this._buildContour();
        this._startMarchingAnts();
        this.eventBus.emit('selection:changed', { hasSelection: true });
        this.eventBus.emit('canvas:needs-repaint');
    }

    _buildContour() {
        const imgData = this.maskCtx.getImageData(0, 0, this.docWidth, this.docHeight);
        const data = imgData.data;
        const w = this.docWidth;
        const h = this.docHeight;

        this._contourPath = new Path2D();
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4;
                if (data[i] === 0) continue;

                if (y === 0 || data[((y - 1) * w + x) * 4] === 0) {
                    this._contourPath.moveTo(x, y);
                    this._contourPath.lineTo(x + 1, y);
                }
                if (y === h - 1 || data[((y + 1) * w + x) * 4] === 0) {
                    this._contourPath.moveTo(x, y + 1);
                    this._contourPath.lineTo(x + 1, y + 1);
                }
                if (x === 0 || data[(y * w + (x - 1)) * 4] === 0) {
                    this._contourPath.moveTo(x, y);
                    this._contourPath.lineTo(x, y + 1);
                }
                if (x === w - 1 || data[(y * w + (x + 1)) * 4] === 0) {
                    this._contourPath.moveTo(x + 1, y);
                    this._contourPath.lineTo(x + 1, y + 1);
                }
            }
        }
    }

    _startMarchingAnts() {
        this._stopMarchingAnts();
        const animate = () => {
            this._antOffset = (this._antOffset + 0.5) % 16;
            this.eventBus.emit('canvas:needs-repaint');
            this._antAnimId = requestAnimationFrame(animate);
        };
        this._antAnimId = requestAnimationFrame(animate);
    }

    _stopMarchingAnts() {
        if (this._antAnimId) {
            cancelAnimationFrame(this._antAnimId);
            this._antAnimId = null;
        }
    }

    drawMarchingAnts(ctx, zoom, panX, panY) {
        if (!this.active || !this._contourPath) return;

        ctx.save();
        ctx.translate(panX, panY);
        ctx.scale(zoom, zoom);
        ctx.lineWidth = 1 / zoom;

        ctx.setLineDash([4 / zoom, 4 / zoom]);
        ctx.lineDashOffset = -this._antOffset / zoom;
        ctx.strokeStyle = 'rgba(0,0,0,0.8)';
        ctx.stroke(this._contourPath);

        ctx.lineDashOffset = -(this._antOffset + 4) / zoom;
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.stroke(this._contourPath);

        ctx.restore();
    }

    resize(w, h) {
        this.docWidth = w;
        this.docHeight = h;
        this.maskCanvas.width = w;
        this.maskCanvas.height = h;
        this.deselect();
    }
}
