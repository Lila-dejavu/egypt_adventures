// Commerce Events - Trading, rest, and shop encounters
// Called with Game instance as `this`

const CommerceEvents = {
    black_market: {
        weight: 4,
        handler() {
            // Delegates to ShopsMixin.blackMarket
            this.blackMarket();
        }
    },

    trading_post: {
        weight: 6,
        handler() {
            // Delegates to ShopsMixin.tradingPost
            this.tradingPost();
        }
    }
};

// Register with EventRegistry
EventRegistry.register(CommerceEvents);
