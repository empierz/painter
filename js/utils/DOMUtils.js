export function el(tag, attrs = {}, children = []) {
    const element = document.createElement(tag);
    for (const [key, val] of Object.entries(attrs)) {
        if (key === 'className') element.className = val;
        else if (key === 'style' && typeof val === 'object') Object.assign(element.style, val);
        else if (key.startsWith('on')) element.addEventListener(key.slice(2).toLowerCase(), val);
        else if (key === 'dataset') Object.assign(element.dataset, val);
        else element.setAttribute(key, val);
    }
    for (const child of Array.isArray(children) ? children : [children]) {
        if (typeof child === 'string') element.appendChild(document.createTextNode(child));
        else if (child) element.appendChild(child);
    }
    return element;
}

export function qs(selector, parent = document) {
    return parent.querySelector(selector);
}

export function qsa(selector, parent = document) {
    return [...parent.querySelectorAll(selector)];
}

export function on(el, event, handler, opts) {
    el.addEventListener(event, handler, opts);
    return () => el.removeEventListener(event, handler, opts);
}

export function clearChildren(element) {
    while (element.firstChild) element.removeChild(element.firstChild);
}

export function createSlider(label, value, min, max, step, onChange) {
    const wrapper = el('div', { className: 'prop-slider' });
    const lbl = el('label', {}, label);
    const input = el('input', { type: 'range', min, max, step, value });
    const valDisplay = el('span', { className: 'prop-value' }, String(Math.round(value * (max <= 1 ? 100 : 1))));
    input.addEventListener('input', () => {
        const v = parseFloat(input.value);
        valDisplay.textContent = max <= 1 ? Math.round(v * 100) : Math.round(v);
        onChange(v);
    });
    wrapper.append(lbl, input, valDisplay);
    return wrapper;
}

export function createSelect(label, options, value, onChange) {
    const wrapper = el('div', { className: 'prop-select' });
    const lbl = el('label', {}, label);
    const select = el('select');
    for (const opt of options) {
        const o = el('option', { value: opt.value }, opt.label);
        if (opt.value === value) o.selected = true;
        select.appendChild(o);
    }
    select.addEventListener('change', () => onChange(select.value));
    wrapper.append(lbl, select);
    return wrapper;
}
