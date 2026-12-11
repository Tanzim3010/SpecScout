import "dotenv/config";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "@/src/app.module";
import { IngestionService } from "@/modules/ingestion/application/ingestion.service";

async function runScraper() {
  const logger = new Logger("ScrapeCLI");
  const shopArg = process.argv[2]; // Optional: e.g. "startech"

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ["log", "warn", "error"],
  });

  try {
    const ingestion = app.get(IngestionService);
    const summary = await ingestion.runAll(shopArg);
    logger.log(
      `Done! Processed ${summary.processed} listings, created ${summary.historyCreated} price history rows.`,
    );
  } finally {
    await app.close();
  }
}

runScraper().catch((err) => {
  console.error("Scrape failed:", err);
  process.exit(1);
});