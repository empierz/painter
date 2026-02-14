export class Layer {
    constructor(id, width, height, name = 'Layer') {
        this.id = id;
        this.name = name;
        this.visible = true;
        this.locked = false;
        this.opacity = 1.0;
        this.blendMode = 'source-over';

        this.canvas = document.createElement('canvas');
        this.canvas.width = width;
        this.canvas.height = height;
        this.ctx = this.canvas.getContext('2d');
    }

    getSnapshot(rect) {
        if (rect) {
            return this.ctx.getImageData(rect.x, rect.y, rect.width, rect.height);
        }
        return this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    }

    restoreSnapshot(imageData, x = 0, y = 0) {
        if (x === 0 && y === 0 && imageData.width === this.canvas.width && imageData.height === this.canvas.height) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.putImageData(imageData, 0, 0);
        } else {
            this.ctx.putImageData(imageData, x, y);
        }
    }

    clear() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    resize(newWidth, newHeight) {
        const temp = document.createElement('canvas');
        temp.width = this.canvas.width;
        temp.height = this.canvas.height;
        temp.getContext('2d').drawImage(this.canvas, 0, 0);
        this.canvas.width = newWidth;
        this.canvas.height = newHeight;
        this.ctx.drawImage(temp, 0, 0);
    }

    getThumbnail(size = 32) {
        const thumb = document.createElement('canvas');
        const w = this.canvas.width;
        const h = this.canvas.height;
        const scale = Math.min(size / w, size / h);
        thumb.width = Math.round(w * scale);
        thumb.height = Math.round(h * scale);
        const ctx = thumb.getContext('2d');
        ctx.drawImage(this.canvas, 0, 0, thumb.width, thumb.height);
        return thumb;
    }

    toJSON() {
        return {
            id: this.id,
            name: this.name,
            visible: this.visible,
            locked: this.locked,
            opacity: this.opacity,
            blendMode: this.blendMode,
            data: this.canvas.toDataURL('image/png')
        };
    }

    static async fromJSON(json, width, height) {
        const layer = new Layer(json.id, width, height, json.name);
        layer.visible = json.visible;
        layer.locked = json.locked;
        layer.opacity = json.opacity;
        layer.blendMode = json.blendMode;
        if (json.data) {
            const img = new Image();
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = reject;
                img.src = json.data;
            });
            layer.ctx.drawImage(img, 0, 0);
        }
        return layer;
    }
}
