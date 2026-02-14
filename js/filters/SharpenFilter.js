import { FilterEngine } from './FilterEngine.js';

export class SharpenFilter {
    static apply(imageData, amount = 1) {
        const center = 1 + 4 * amount;
        const edge = -amount;
        const kernel = [
            0, edge, 0,
            edge, center, edge,
            0, edge, 0
        ];
        return FilterEngine.convolve(imageData, kernel, 3);
    }
}
