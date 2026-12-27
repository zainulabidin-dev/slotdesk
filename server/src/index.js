import { config } from "./config/env.js";
import { createApp } from "./app.js";
import { BookingService } from "./services/bookingService.js";
import { MemoryStore } from "./store/memoryStore.js";
import { MongoStore } from "./store/mongoStore.js";

async function main() {
  let store;
  if (config.mongoUri) {
    store = new MongoStore(config.mongoUri);
    await store.connect();
    console.log("SlotDesk: MongoDB persistence enabled.");
  } else {
    store = new MemoryStore();
    console.log("SlotDesk: in-memory demo mode (set MONGODB_URI to persist).");
  }
  const service = new BookingService(store);
  await service.seedIfEmpty();
  const app = createApp(service);
  app.listen(config.port, () => console.log(`SlotDesk API listening on http://localhost:${config.port}`));
}

main().catch((err) => {
  console.error("SlotDesk server failed to start:", err.message);
  process.exit(1);
});
