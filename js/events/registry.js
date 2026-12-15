// Event Registry - Central event system
// All events are registered here with their weights and handlers

const EventRegistry = {
    events: {},

    // Register events from a domain module
    register(domainEvents) {
        Object.assign(this.events, domainEvents);
    },

    // Get total weight of all events
    getTotalWeight() {
        return Object.values(this.events).reduce((sum, e) => sum + e.weight, 0);
    },

    // Choose a random event based on weights, optionally excluding a Set of event names
    chooseEvent(excludedSet) {
        const entries = Object.entries(this.events).filter(([name, ev]) => {
            if (!ev || !(ev.weight > 0)) return false;
            if (excludedSet && excludedSet.has(name)) return false;
            return true;
        });
        const total = entries.reduce((sum, [, e]) => sum + e.weight, 0);
        if (total <= 0) return 'empty';
        let r = Math.random() * total;
        for (const [name, event] of entries) {
            r -= event.weight;
            if (r <= 0) return name;
        }
        return entries[entries.length - 1][0] || 'empty';
    },

    // Trigger an event by name, with game instance as context
    triggerEvent(game, eventName) {
        const event = this.events[eventName];
        if (!event || typeof event.handler !== 'function') {
            console.warn(`Event not found or invalid: ${eventName}`);
            return false;
        }
        try {
            event.handler.call(game);
            return true;
        } catch (e) {
            console.error(`Event handler failed: ${eventName}`, e);
            if (typeof showMessage === 'function') {
                showMessage(`⚠️ 事件執行發生錯誤`);
            }
            return false;
        }
    },

    // Check if an event exists
    hasEvent(name) {
        return name in this.events;
    },

    // Get event info
    getEvent(name) {
        return this.events[name];
    }
};

// Direct combat encounters on the normal map (~50% total encounter rate:
// monster ~32%, elite ~13%, mini_boss ~5% alongside 198 weight of non-combat events (rescaled 2026-12-15 after deleting 6 duplicate events))
EventRegistry.register({
    monster: {
        weight: 127,
        handler() { this.battle('monster'); }
    },
    elite: {
        weight: 52,
        handler() { this.battle('elite'); }
    },
    mini_boss: {
        weight: 20,
        handler() { this.battle('mini_boss'); }
    }
});

// Backwards compatibility: chooseEvent(excludedSet?) global function
function chooseEvent(excludedSet) {
    return EventRegistry.chooseEvent(excludedSet);
}
