import { loadImage, canvasToBlob, downloadBlob, readFileAsText, readFileAsDataURL } from '../utils/ImageUtils.js';

export class ProjectManager {
    constructor(eventBus, layerManager, canvasManager) {
        this.eventBus = eventBus;
        this.layerManager = layerManager;
        this.canvasManager = canvasManager;

        eventBus.on('project:new', () => this.newProject());
        eventBus.on('project:open', () => this.openImage());
        eventBus.on('project:save', () => this.saveProject());
        eventBus.on('project:export', () => this.exportImage());
        eventBus.on('project:open-project', () => this.openProject());
    }

    newProject(width, height, bgColor) {
        if (!width) {
            this.eventBus.emit('dialog:new-document');
            return;
        }

        this.layerManager.resizeAll(width, height);
        this.canvasManager.updateDocumentSize(width, height);

        // Clear all layers and create a fresh background
        this.layerManager.layers = [];
        this.layerManager._nextId = 0;
        const bg = this.layerManager.createLayer('Background');
        if (bgColor && bgColor !== 'transparent') {
            bg.ctx.fillStyle = bgColor;
            bg.ctx.fillRect(0, 0, width, height);
        }

        this.canvasManager.centerView();
        this.eventBus.emit('canvas:needs-repaint');
    }

    async openImage() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*,.painter';
        input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;

            if (file.name.endsWith('.painter')) {
                const text = await readFileAsText(file);
                const json = JSON.parse(text);
                this._loadProject(json);
                return;
            }

            const dataURL = await readFileAsDataURL(file);
            const img = await loadImage(dataURL);

            this.layerManager.resizeAll(img.width, img.height);
            this.canvasManager.updateDocumentSize(img.width, img.height);

            this.layerManager.layers = [];
            this.layerManager._nextId = 0;
            const layer = this.layerManager.createLayer(file.name);
            layer.ctx.drawImage(img, 0, 0);

            this.canvasManager.centerView();
            this.eventBus.emit('canvas:needs-repaint');
        };
        input.click();
    }

    saveProject() {
        const json = {
            version: 1,
            name: 'Painter Project',
            width: this.layerManager.docWidth,
            height: this.layerManager.docHeight,
            ...this.layerManager.toJSON()
        };
        const blob = new Blob([JSON.stringify(json)], { type: 'application/json' });
        downloadBlob(blob, 'project.painter');
    }

    async openProject() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.painter';
        input.onchange = async () => {
            const file = input.files[0];
            if (!file) return;
            const text = await readFileAsText(file);
            const json = JSON.parse(text);
            this._loadProject(json);
        };
        input.click();
    }

    async _loadProject(json) {
        this.layerManager.docWidth = json.width;
        this.layerManager.docHeight = json.height;
        this.canvasManager.updateDocumentSize(json.width, json.height);
        await this.layerManager.fromJSON(json);
        this.canvasManager.centerView();
    }

    async exportImage(format = 'image/png', quality = 0.92) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = this.layerManager.docWidth;
        tempCanvas.height = this.layerManager.docHeight;
        const ctx = tempCanvas.getContext('2d');

        // White background for JPEG
        if (format === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        }

        this.layerManager.compositeTo(ctx);
        const blob = await canvasToBlob(tempCanvas, format, quality);

        const ext = format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : 'webp';
        downloadBlob(blob, `painting.${ext}`);
    }
}
