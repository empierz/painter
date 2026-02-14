export class PanelManager {
    constructor(containerEl, eventBus) {
        this.container = containerEl;
        this.eventBus = eventBus;

        // Toggle panel collapse on header click
        const headers = this.container.querySelectorAll('.panel-header');
        headers.forEach(header => {
            header.addEventListener('click', () => {
                header.parentElement.classList.toggle('collapsed');
            });
        });
    }
}
