export class Tool {
    constructor(id, name, icon, cursor, shortcut, eventBus) {
        this.id = id;
        this.name = name;
        this.icon = icon;
        this.cursor = cursor;
        this.shortcut = shortcut;
        this.eventBus = eventBus;
        this.isActive = false;
    }

    activate() { this.isActive = true; }
    deactivate() { this.isActive = false; }

    onPointerDown(x, y, e) {}
    onPointerMove(x, y, e) {}
    onPointerUp(x, y, e) {}
    onKeyDown(e) {}
    onKeyUp(e) {}

    getProperties() { return []; }
    getCursor() { return this.cursor; }
}
