export class ToolManager {
    constructor(eventBus) {
        this.eventBus = eventBus;
        this.tools = new Map();
        this.activeTool = null;
        this.activeToolId = null;
    }

    register(tool) {
        this.tools.set(tool.id, tool);
    }

    activate(toolId) {
        const tool = this.tools.get(toolId);
        if (!tool) return;
        if (this.activeTool) {
            this.activeTool.deactivate();
        }
        this.activeTool = tool;
        this.activeToolId = toolId;
        tool.activate();
        this.eventBus.emit('tool:activated', { toolId, tool });
    }

    getActiveTool() {
        return this.activeTool;
    }

    getTool(id) {
        return this.tools.get(id);
    }

    getAllTools() {
        return [...this.tools.values()];
    }

    handleShortcut(key) {
        for (const tool of this.tools.values()) {
            if (tool.shortcut && tool.shortcut.toLowerCase() === key.toLowerCase()) {
                this.activate(tool.id);
                return true;
            }
        }
        return false;
    }
}
