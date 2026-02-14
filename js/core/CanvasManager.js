import { createCheckerPattern } from '../utils/ImageUtils.js';
import { clamp } from '../utils/MathUtils.js';

export class CanvasManager {
    constructor(containerEl, eventBus, layerManager) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this.layerManager = layerManager;
        this.selectionManager = null;

        this.docWidth = layerManager.docWidth;
        this.docHeight = layerManager.docHeight;

        // Display canvas (what the user sees)
        this.displayCanvas = document.createElement('canvas');
        this.displayCanvas.style.position = 'absolute';
        this.container.querySelector('#canvas-wrapper').appendChild(this.displayCanvas);
        this.displayCtx = this.displayCanvas.getContext('2d');

        // Compositing buffer (document size)
        this.compositeCanvas = document.createElement('canvas');
        this.compositeCanvas.width = this.docWidth;
        this.compositeCanvas.height = this.docHeight;
        this.compositeCtx = this.compositeCanvas.getContext('2d');

        // Overlay for tool previews (document size)
        this.overlayCanvas = document.createElement('canvas');
        this.overlayCanvas.width = this.docWidth;
        this.overlayCanvas.height = this.docHeight;
        this.overlayCtx = this.overlayCanvas.getContext('2d');

        // Checker pattern for transparency
        this.checkerPattern = null;
        this._initChecker();

        // View state
        this.zoom = 1.0;
        this.panX = 0;
        this.panY = 0;
        this._isPanning = false;
        this._spaceDown = false;
        this._panStartX = 0;
        this._panStartY = 0;
        this._panStartPanX = 0;
        this._panStartPanY = 0;

        // Pointer state for tool routing
        this._isPointerDown = false;
        this.onPointerEvent = null;

        this._rafId = null;
        this._setupEvents();
        this._resizeObserver = new ResizeObserver(() => this.resizeDisplay());
        this._resizeObserver.observe(this.container);
        this.resizeDisplay();

        this.eventBus.on('canvas:needs-repaint', () => this.requestRepaint());
    }

    _initChecker() {
        const pattern = createCheckerPattern(8);
        const ctx = document.createElement('canvas').getContext('2d');
        this.checkerPattern = ctx.createPattern(pattern, 'repeat');
    }

    resizeDisplay() {
        const rect = this.container.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        this.displayCanvas.width = rect.width * dpr;
        this.displayCanvas.height = rect.height * dpr;
        this.displayCanvas.style.width = rect.width + 'px';
        this.displayCanvas.style.height = rect.height + 'px';
        this.displayCtx.scale(dpr, dpr);
        this._displayWidth = rect.width;
        this._displayHeight = rect.height;
        this.requestRepaint();
    }

    centerView() {
        this.zoom = Math.min(
            (this._displayWidth - 40) / this.docWidth,
            (this._displayHeight - 40) / this.docHeight,
            1
        );
        this.panX = (this._displayWidth - this.docWidth * this.zoom) / 2;
        this.panY = (this._displayHeight - this.docHeight * this.zoom) / 2;
        this.eventBus.emit('canvas:zoom-changed', { zoom: this.zoom });
        this.requestRepaint();
    }

    requestRepaint() {
        if (this._rafId) return;
        this._rafId = requestAnimationFrame(() => {
            this._rafId = null;
            this.render();
        });
    }

    render() {
        const ctx = this.displayCtx;
        const dpr = window.devicePixelRatio || 1;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, this._displayWidth, this._displayHeight);

        ctx.save();
        ctx.translate(this.panX, this.panY);
        ctx.scale(this.zoom, this.zoom);

        // Checker background for transparency
        ctx.save();
        ctx.fillStyle = this.checkerPattern;
        ctx.fillRect(0, 0, this.docWidth, this.docHeight);
        ctx.restore();

        // Composite all layers
        this.compositeCtx.clearRect(0, 0, this.docWidth, this.docHeight);
        this.layerManager.compositeTo(this.compositeCtx);

        ctx.imageSmoothingEnabled = this.zoom < 4;
        ctx.drawImage(this.compositeCanvas, 0, 0);

        // Tool overlay
        ctx.drawImage(this.overlayCanvas, 0, 0);

        ctx.restore();

        // Pixel grid at high zoom
        if (this.zoom >= 8) {
            this._drawPixelGrid(ctx);
        }

        // Document border
        ctx.strokeStyle = '#666';
        ctx.lineWidth = 1;
        ctx.strokeRect(
            this.panX - 0.5,
            this.panY - 0.5,
            this.docWidth * this.zoom + 1,
            this.docHeight * this.zoom + 1
        );

        // Selection marching ants
        if (this.selectionManager) {
            this.selectionManager.drawMarchingAnts(ctx, this.zoom, this.panX, this.panY);
        }

        ctx.restore();
    }

    _drawPixelGrid(ctx) {
        ctx.save();
        ctx.strokeStyle = 'rgba(128,128,128,0.25)';
        ctx.lineWidth = 1;

        const startX = Math.max(0, Math.floor(-this.panX / this.zoom));
        const startY = Math.max(0, Math.floor(-this.panY / this.zoom));
        const endX = Math.min(this.docWidth, Math.ceil((this._displayWidth - this.panX) / this.zoom));
        const endY = Math.min(this.docHeight, Math.ceil((this._displayHeight - this.panY) / this.zoom));

        ctx.beginPath();
        for (let x = startX; x <= endX; x++) {
            const sx = Math.round(x * this.zoom + this.panX) + 0.5;
            ctx.moveTo(sx, Math.round(startY * this.zoom + this.panY));
            ctx.lineTo(sx, Math.round(endY * this.zoom + this.panY));
        }
        for (let y = startY; y <= endY; y++) {
            const sy = Math.round(y * this.zoom + this.panY) + 0.5;
            ctx.moveTo(Math.round(startX * this.zoom + this.panX), sy);
            ctx.lineTo(Math.round(endX * this.zoom + this.panX), sy);
        }
        ctx.stroke();
        ctx.restore();
    }

    screenToCanvas(screenX, screenY) {
        return {
            x: (screenX - this.panX) / this.zoom,
            y: (screenY - this.panY) / this.zoom
        };
    }

    canvasToScreen(canvasX, canvasY) {
        return {
            x: canvasX * this.zoom + this.panX,
            y: canvasY * this.zoom + this.panY
        };
    }

    setZoom(newZoom, centerScreenX, centerScreenY) {
        newZoom = clamp(newZoom, 0.05, 64);
        if (centerScreenX !== undefined) {
            const canvasPos = this.screenToCanvas(centerScreenX, centerScreenY);
            this.zoom = newZoom;
            this.panX = centerScreenX - canvasPos.x * this.zoom;
            this.panY = centerScreenY - canvasPos.y * this.zoom;
        } else {
            const cx = this._displayWidth / 2;
            const cy = this._displayHeight / 2;
            const canvasPos = this.screenToCanvas(cx, cy);
            this.zoom = newZoom;
            this.panX = cx - canvasPos.x * this.zoom;
            this.panY = cy - canvasPos.y * this.zoom;
        }
        this.eventBus.emit('canvas:zoom-changed', { zoom: this.zoom });
        this.requestRepaint();
    }

    clearOverlay() {
        this.overlayCtx.clearRect(0, 0, this.docWidth, this.docHeight);
    }

    updateDocumentSize(w, h) {
        this.docWidth = w;
        this.docHeight = h;
        this.compositeCanvas.width = w;
        this.compositeCanvas.height = h;
        this.overlayCanvas.width = w;
        this.overlayCanvas.height = h;
        this.centerView();
    }

    _setupEvents() {
        const c = this.container;

        c.addEventListener('pointerdown', (e) => this._onPointerDown(e));
        c.addEventListener('pointermove', (e) => this._onPointerMove(e));
        c.addEventListener('pointerup', (e) => this._onPointerUp(e));
        c.addEventListener('pointerleave', (e) => this._onPointerUp(e));
        c.addEventListener('wheel', (e) => this._onWheel(e), { passive: false });
        c.addEventListener('contextmenu', (e) => e.preventDefault());

        document.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && !e.repeat) {
                this._spaceDown = true;
                this.container.style.cursor = 'grab';
            }
        });
        document.addEventListener('keyup', (e) => {
            if (e.code === 'Space') {
                this._spaceDown = false;
                if (!this._isPanning) {
                    this.container.style.cursor = 'crosshair';
                }
            }
        });
    }

    _getLocalCoords(e) {
        const rect = this.container.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    _onPointerDown(e) {
        const { x, y } = this._getLocalCoords(e);

        // Middle mouse or space+left = pan
        if (e.button === 1 || (e.button === 0 && this._spaceDown)) {
            this._isPanning = true;
            this._panStartX = x;
            this._panStartY = y;
            this._panStartPanX = this.panX;
            this._panStartPanY = this.panY;
            this.container.style.cursor = 'grabbing';
            try { this.container.setPointerCapture(e.pointerId); } catch {}
            return;
        }

        if (e.button === 0) {
            this._isPointerDown = true;
            const canvasCoord = this.screenToCanvas(x, y);
            try { this.container.setPointerCapture(e.pointerId); } catch {}
            if (this.onPointerEvent) {
                this.onPointerEvent('down', canvasCoord.x, canvasCoord.y, e);
            }
        }
    }

    _onPointerMove(e) {
        const { x, y } = this._getLocalCoords(e);
        const canvasCoord = this.screenToCanvas(x, y);

        this.eventBus.emit('canvas:cursor-moved', {
            x: Math.floor(canvasCoord.x),
            y: Math.floor(canvasCoord.y)
        });

        if (this._isPanning) {
            this.panX = this._panStartPanX + (x - this._panStartX);
            this.panY = this._panStartPanY + (y - this._panStartY);
            this.requestRepaint();
            return;
        }

        if (this._isPointerDown && this.onPointerEvent) {
            this.onPointerEvent('move', canvasCoord.x, canvasCoord.y, e);
        }
    }

    _onPointerUp(e) {
        if (this._isPanning) {
            this._isPanning = false;
            this.container.style.cursor = this._spaceDown ? 'grab' : 'crosshair';
            return;
        }

        if (this._isPointerDown) {
            this._isPointerDown = false;
            const { x, y } = this._getLocalCoords(e);
            const canvasCoord = this.screenToCanvas(x, y);
            if (this.onPointerEvent) {
                this.onPointerEvent('up', canvasCoord.x, canvasCoord.y, e);
            }
        }
    }

    _onWheel(e) {
        e.preventDefault();
        const { x, y } = this._getLocalCoords(e);

        if (e.ctrlKey || e.metaKey) {
            // Zoom
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            this.setZoom(this.zoom * factor, x, y);
        } else {
            // Scroll to pan
            this.panX -= e.deltaX;
            this.panY -= e.deltaY;
            this.requestRepaint();
        }
    }
}
