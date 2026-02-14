import { FilterEngine } from './FilterEngine.js';

export class BlurFilter {
    static generateKernel(radius) {
        const size = radius * 2 + 1;
        const kernel = new Float32Array(size);
        const sigma = Math.max(radius / 3, 0.1);
        let sum = 0;
        for (let i = 0; i < size; i++) {
            const x = i - radius;
            kernel[i] = Math.exp(-(x * x) / (2 * sigma * sigma));
            sum += kernel[i];
        }
        for (let i = 0; i < size; i++) kernel[i] /= sum;
        return kernel;
    }

    static apply(imageData, radius) {
        if (radius < 1) return imageData;
        const kernel = this.generateKernel(Math.round(radius));
        return FilterEngine.separableConvolve(imageData, kernel);
    }
}
