import { el, clearChildren, createSlider, createSelect } from '../utils/DOMUtils.js';

export class PropertyBar {
    constructor(containerEl, eventBus, toolManager) {
        this.container = containerEl;
        this.eventBus = eventBus;
        this.toolManager = toolManager;

        eventBus.on('tool:activated', ({ tool }) => this._renderProperties(tool));
    }

    _renderProperties(tool) {
        clearChildren(this.container);
        const props = tool.getProperties();

        for (const prop of props) {
            if (prop.type === 'slider') {
                const slider = createSlider(
                    prop.label,
                    prop.value,
                    prop.min,
                    prop.max,
                    prop.step || 1,
                    (val) => {
                        tool[prop.key] = val;
                    }
                );
                this.container.appendChild(slider);
            } else if (prop.type === 'select') {
                const select = createSelect(
                    prop.label,
                    prop.options,
                    prop.value,
                    (val) => {
                        tool[prop.key] = val;
                    }
                );
                this.container.appendChild(select);
            }
        }
    }
}
