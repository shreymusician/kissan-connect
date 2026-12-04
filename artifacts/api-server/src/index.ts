import { createApp } from "./app";
import { env } from "./env";
import { logger } from "./lib/logger";
import { fileStore, mongoStore } from "./lib/store";
import { warmPrices } from "./routes/prices";

try {
  const store = env.mongoUri ? await mongoStore(env.mongoUri) : await fileStore(env.dataDir);
  warmPrices();
  createApp(store).listen(env.port, (err?: Error) => {
    if (err) {
      logger.fatal({ message: err.message }, "could not start the server");
      process.exit(1);
    }
    logger.info(`KisanConnect running on http://localhost:${env.port} (database: ${store.kind === "mongodb" ? "MongoDB" : "local file, demo mode"}, AI: ${env.openaiKey ? "on" : "off"})`);
  });
} catch (err) {
  logger.fatal({ message: (err as Error).message }, "could not start the server");
  process.exit(1);
}
