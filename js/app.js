import { EventBus } from './core/EventBus.js';
import { CanvasManager } from './core/CanvasManager.js';
import { LayerManager } from './core/LayerManager.js';
import { HistoryManager } from './core/HistoryManager.js';
import { SelectionManager } from './core/SelectionManager.js';
import { ProjectManager } from './core/ProjectManager.js';
import { ClipboardManager } from './core/ClipboardManager.js';

import { ToolManager } from './tools/ToolManager.js';
import { BrushTool } from './tools/BrushTool.js';
import { EraserTool } from './tools/EraserTool.js';
import { MoveTool } from './tools/MoveTool.js';
import { EyedropperTool } from './tools/EyedropperTool.js';
import { FillTool } from './tools/FillTool.js';
import { RectMarqueeTool, EllipseMarqueeTool, LassoTool } from './tools/SelectionTools.js';
import { MagicWandTool } from './tools/MagicWandTool.js';
import { RectShapeTool, EllipseShapeTool, LineShapeTool } from './tools/ShapeTools.js';
import { TextTool } from './tools/TextTool.js';
import { TransformTool } from './tools/TransformTool.js';

import { MenuBar } from './ui/MenuBar.js';
import { Toolbar } from './ui/Toolbar.js';
import { PropertyBar } from './ui/PropertyBar.js';
import { LayerPanel } from './ui/LayerPanel.js';
import { HistoryPanel } from './ui/HistoryPanel.js';
import { ColorPanel } from './ui/ColorPanel.js';
import { StatusBar } from './ui/StatusBar.js';
import { DialogManager } from './ui/DialogManager.js';
import { PanelManager } from './ui/PanelManager.js';

import { KeyboardShortcuts } from './utils/KeyboardShortcuts.js';
import { BlurFilter } from './filters/BlurFilter.js';
import { SharpenFilter } from './filters/SharpenFilter.js';
import { AdjustmentFilters } from './filters/AdjustmentFilters.js';

class PainterApp {
    constructor() {
        this.eventBus = new EventBus();
        this.docWidth = 800;
        this.docHeight = 600;
    }

    init() {
        const eb = this.eventBus;

        // Core
        this.layerManager = new LayerManager(this.docWidth, this.docHeight, eb);
        this.canvasManager = new CanvasManager(
            document.getElementById('canvas-container'), eb, this.layerManager
        );
        this.selectionManager = new SelectionManager(this.docWidth, this.docHeight, eb);
        this.canvasManager.selectionManager = this.selectionManager;
        this.historyManager = new HistoryManager(eb, this.layerManager);
        this.projectManager = new ProjectManager(eb, this.layerManager, this.canvasManager);
        this.clipboardManager = new ClipboardManager(eb, this.layerManager, this.selectionManager);

        // Tools
        this.toolManager = new ToolManager(eb);
        this.toolManager.register(new MoveTool(eb, this.layerManager));
        this.toolManager.register(new RectMarqueeTool(eb, this.selectionManager, this.canvasManager));
        this.toolManager.register(new EllipseMarqueeTool(eb, this.selectionManager, this.canvasManager));
        this.toolManager.register(new LassoTool(eb, this.selectionManager, this.canvasManager));
        this.toolManager.register(new MagicWandTool(eb, this.selectionManager, this.canvasManager));
        this.toolManager.register(new BrushTool(eb, this.layerManager));
        this.toolManager.register(new EraserTool(eb, this.layerManager));
        this.toolManager.register(new FillTool(eb, this.layerManager));
        this.toolManager.register(new TextTool(eb, this.layerManager, this.canvasManager));
        this.toolManager.register(new RectShapeTool(eb, this.layerManager, this.canvasManager));
        this.toolManager.register(new EllipseShapeTool(eb, this.layerManager, this.canvasManager));
        this.toolManager.register(new LineShapeTool(eb, this.layerManager, this.canvasManager));
        this.toolManager.register(new EyedropperTool(eb, this.canvasManager));
        this.toolManager.register(new TransformTool(eb, this.layerManager, this.canvasManager));

        // UI
        this.menuBar = new MenuBar(document.getElementById('menu-bar'), eb);
        this.toolbar = new Toolbar(document.getElementById('toolbar'), eb, this.toolManager);
        this.propertyBar = new PropertyBar(document.getElementById('property-bar'), eb, this.toolManager);
        this.layerPanel = new LayerPanel(document.getElementById('layer-panel'), eb, this.layerManager);
        this.historyPanel = new HistoryPanel(document.getElementById('history-panel'), eb);
        this.colorPanel = new ColorPanel(document.getElementById('color-panel'), eb);
        this.statusBar = new StatusBar(document.getElementById('status-bar'), eb, this.canvasManager);
        this.dialogManager = new DialogManager(eb);
        this.panelManager = new PanelManager(document.getElementById('panels-right'), eb);
        this.shortcuts = new KeyboardShortcuts(eb, this.toolManager);

        // Create initial white background layer
        const bg = this.layerManager.createLayer('Background');
        bg.ctx.fillStyle = '#ffffff';
        bg.ctx.fillRect(0, 0, this.docWidth, this.docHeight);

        // Wire canvas input to active tool
        this.canvasManager.onPointerEvent = (type, cx, cy, event) => {
            const tool = this.toolManager.getActiveTool();
            if (!tool) return;
            if (type === 'down') tool.onPointerDown(cx, cy, event);
            else if (type === 'move') tool.onPointerMove(cx, cy, event);
            else if (type === 'up') tool.onPointerUp(cx, cy, event);
        };

        // Key routing to active tool
        document.addEventListener('keydown', (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
            const tool = this.toolManager.getActiveTool();
            if (tool) tool.onKeyDown(e);

            // Ctrl+T for transform
            if ((e.ctrlKey || e.metaKey) && e.key === 't') {
                e.preventDefault();
                eb.emit('transform:activate');
            }
        });

        // Zoom shortcuts
        eb.on('canvas:zoom-in', () => this.canvasManager.setZoom(this.canvasManager.zoom * 1.25));
        eb.on('canvas:zoom-out', () => this.canvasManager.setZoom(this.canvasManager.zoom / 1.25));
        eb.on('canvas:zoom-fit', () => this.canvasManager.centerView());
        eb.on('canvas:zoom-100', () => this.canvasManager.setZoom(1));

        // Tool size shortcuts
        eb.on('tool:decrease-size', () => {
            const tool = this.toolManager.getActiveTool();
            if (tool && 'size' in tool) {
                tool.size = Math.max(1, tool.size - (tool.size > 10 ? 5 : 1));
                eb.emit('tool:activated', { toolId: tool.id, tool });
            }
        });
        eb.on('tool:increase-size', () => {
            const tool = this.toolManager.getActiveTool();
            if (tool && 'size' in tool) {
                tool.size = Math.min(500, tool.size + (tool.size >= 10 ? 5 : 1));
                eb.emit('tool:activated', { toolId: tool.id, tool });
            }
        });

        // Color swap/reset
        eb.on('color:swap', () => {
            if (this.colorPanel) this.colorPanel._swap();
        });
        eb.on('color:reset', () => {
            if (this.colorPanel) this.colorPanel._resetColors();
        });

        // Image operations
        eb.on('image:flatten', () => this.layerManager.flattenAll());

        // Filter wiring
        this._setupFilters();

        // New document dialog result
        eb.on('project:create', ({ width, height, bgColor }) => {
            this.projectManager.newProject(width, height, bgColor);
            this.selectionManager.resize(width, height);
            this.statusBar.updateSize(width, height);
        });

        // Export dialog result
        eb.on('project:export-image', ({ format, quality }) => {
            this.projectManager.exportImage(format, quality);
        });

        // Activate default tool (after all UI is created so PropertyBar receives the event)
        this.toolManager.activate('brush');

        // Center view and initial render
        this.canvasManager.centerView();
        eb.emit('canvas:needs-repaint');
    }

    _setupFilters() {
        const eb = this.eventBus;

        eb.on('filter:blur', () => {
            eb.emit('dialog:filter', {
                title: 'Gaussian Blur',
                params: [{ key: 'radius', label: 'Radius', value: 3, min: 1, max: 50, step: 1 }],
                onApply: ({ radius }) => this._applyFilter(layer => {
                    const imgData = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
                    const result = BlurFilter.apply(imgData, radius);
                    layer.ctx.putImageData(result, 0, 0);
                })
            });
        });

        eb.on('filter:sharpen', () => {
            eb.emit('dialog:filter', {
                title: 'Sharpen',
                params: [{ key: 'amount', label: 'Amount', value: 1, min: 0.1, max: 5, step: 0.1 }],
                onApply: ({ amount }) => this._applyFilter(layer => {
                    const imgData = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
                    const result = SharpenFilter.apply(imgData, amount);
                    layer.ctx.putImageData(result, 0, 0);
                })
            });
        });

        eb.on('filter:brightness-contrast', () => {
            eb.emit('dialog:filter', {
                title: 'Brightness/Contrast',
                params: [
                    { key: 'brightness', label: 'Brightness', value: 0, min: -100, max: 100, step: 1 },
                    { key: 'contrast', label: 'Contrast', value: 0, min: -100, max: 100, step: 1 },
                ],
                onApply: ({ brightness, contrast }) => this._applyFilter(layer => {
                    let imgData = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
                    if (brightness !== 0) imgData = AdjustmentFilters.brightness(imgData, brightness);
                    if (contrast !== 0) imgData = AdjustmentFilters.contrast(imgData, contrast);
                    layer.ctx.putImageData(imgData, 0, 0);
                })
            });
        });

        eb.on('filter:hue-saturation', () => {
            eb.emit('dialog:filter', {
                title: 'Hue/Saturation',
                params: [
                    { key: 'hue', label: 'Hue', value: 0, min: -180, max: 180, step: 1 },
                    { key: 'saturation', label: 'Saturation', value: 100, min: 0, max: 200, step: 1 },
                ],
                onApply: ({ hue, saturation }) => this._applyFilter(layer => {
                    const imgData = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
                    const result = AdjustmentFilters.hueSaturation(imgData, hue, saturation / 100);
                    layer.ctx.putImageData(result, 0, 0);
                })
            });
        });

        eb.on('filter:invert', () => this._applyFilter(layer => {
            const imgData = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
            const result = AdjustmentFilters.invert(imgData);
            layer.ctx.putImageData(result, 0, 0);
        }));

        eb.on('filter:grayscale', () => this._applyFilter(layer => {
            const imgData = layer.ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
            const result = AdjustmentFilters.grayscale(imgData);
            layer.ctx.putImageData(result, 0, 0);
        }));
    }

    _applyFilter(filterFn) {
        const layer = this.layerManager.getActiveLayer();
        if (!layer || layer.locked) return;
        const preSnapshot = layer.getSnapshot();
        filterFn(layer);
        this.eventBus.emit('history:push', {
            label: 'Filter',
            snapshots: [{ layerId: layer.id, imageData: preSnapshot }]
        });
        this.eventBus.emit('canvas:needs-repaint');
    }
}

// Boot
window.addEventListener('DOMContentLoaded', () => {
    const app = new PainterApp();
    app.init();
    window.painterApp = app;
});
