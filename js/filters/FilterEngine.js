export class FilterEngine {
    static separableConvolve(imageData, kernel) {
        const temp = this._convolve1D(imageData, kernel, true);
        return this._convolve1D(temp, kernel, false);
    }

    static _convolve1D(imageData, kernel, horizontal) {
        const src = imageData.data;
        const w = imageData.width;
        const h = imageData.height;
        const output = new ImageData(w, h);
        const dst = output.data;
        const half = Math.floor(kernel.length / 2);

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let r = 0, g = 0, b = 0, a = 0;
                for (let k = -half; k <= half; k++) {
                    let px, py;
                    if (horizontal) {
                        px = Math.min(w - 1, Math.max(0, x + k));
                        py = y;
                    } else {
                        px = x;
                        py = Math.min(h - 1, Math.max(0, y + k));
                    }
                    const si = (py * w + px) * 4;
                    const weight = kernel[k + half];
                    r += src[si] * weight;
                    g += src[si + 1] * weight;
                    b += src[si + 2] * weight;
                    a += src[si + 3] * weight;
                }
                const di = (y * w + x) * 4;
                dst[di] = Math.min(255, Math.max(0, Math.round(r)));
                dst[di + 1] = Math.min(255, Math.max(0, Math.round(g)));
                dst[di + 2] = Math.min(255, Math.max(0, Math.round(b)));
                dst[di + 3] = Math.min(255, Math.max(0, Math.round(a)));
            }
        }
        return output;
    }

    static convolve(imageData, kernel, kernelSize) {
        const src = imageData.data;
        const w = imageData.width;
        const h = imageData.height;
        const output = new ImageData(w, h);
        const dst = output.data;
        const half = Math.floor(kernelSize / 2);

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                let r = 0, g = 0, b = 0;
                for (let ky = -half; ky <= half; ky++) {
                    for (let kx = -half; kx <= half; kx++) {
                        const px = Math.min(w - 1, Math.max(0, x + kx));
                        const py = Math.min(h - 1, Math.max(0, y + ky));
                        const si = (py * w + px) * 4;
                        const ki = (ky + half) * kernelSize + (kx + half);
                        r += src[si] * kernel[ki];
                        g += src[si + 1] * kernel[ki];
                        b += src[si + 2] * kernel[ki];
                    }
                }
                const di = (y * w + x) * 4;
                dst[di] = Math.min(255, Math.max(0, Math.round(r)));
                dst[di + 1] = Math.min(255, Math.max(0, Math.round(g)));
                dst[di + 2] = Math.min(255, Math.max(0, Math.round(b)));
                dst[di + 3] = src[(y * w + x) * 4 + 3];
            }
        }
        return output;
    }

    static perPixel(imageData, fn) {
        const output = new ImageData(imageData.width, imageData.height);
        const src = imageData.data;
        const dst = output.data;
        for (let i = 0; i < src.length; i += 4) {
            const [r, g, b, a] = fn(src[i], src[i + 1], src[i + 2], src[i + 3]);
            dst[i] = r;
            dst[i + 1] = g;
            dst[i + 2] = b;
            dst[i + 3] = a;
        }
        return output;
    }
}
