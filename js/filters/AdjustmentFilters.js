import { FilterEngine } from './FilterEngine.js';
import { rgbToHsl, hslToRgb } from '../utils/ColorUtils.js';

export class AdjustmentFilters {
    static brightness(imageData, amount) {
        // amount: -100 to 100
        const factor = amount * 2.55;
        return FilterEngine.perPixel(imageData, (r, g, b, a) => [
            Math.min(255, Math.max(0, r + factor)),
            Math.min(255, Math.max(0, g + factor)),
            Math.min(255, Math.max(0, b + factor)),
            a
        ]);
    }

    static contrast(imageData, amount) {
        // amount: -100 to 100
        const factor = (259 * (amount + 255)) / (255 * (259 - amount));
        return FilterEngine.perPixel(imageData, (r, g, b, a) => [
            Math.min(255, Math.max(0, factor * (r - 128) + 128)),
            Math.min(255, Math.max(0, factor * (g - 128) + 128)),
            Math.min(255, Math.max(0, factor * (b - 128) + 128)),
            a
        ]);
    }

    static hueSaturation(imageData, hueShift, saturationMul) {
        // hueShift: -180 to 180 degrees, saturationMul: 0 to 2 (1 = no change)
        return FilterEngine.perPixel(imageData, (r, g, b, a) => {
            let [h, s, l] = rgbToHsl(r, g, b);
            h = (h + hueShift + 360) % 360;
            s = Math.min(1, Math.max(0, s * saturationMul));
            const [nr, ng, nb] = hslToRgb(h, s, l);
            return [nr, ng, nb, a];
        });
    }

    static invert(imageData) {
        return FilterEngine.perPixel(imageData, (r, g, b, a) => [
            255 - r, 255 - g, 255 - b, a
        ]);
    }

    static grayscale(imageData) {
        return FilterEngine.perPixel(imageData, (r, g, b, a) => {
            const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
            return [gray, gray, gray, a];
        });
    }
}
