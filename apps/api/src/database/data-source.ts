import "dotenv/config";
import { DataSource } from "typeorm";
import { PostgresConnectionOptions } from "typeorm/driver/postgres/PostgresConnectionOptions";
import { dataSourceOptions } from "@/config/database.config";

const cliUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

const AppDataSource = new DataSource({
  ...(dataSourceOptions as PostgresConnectionOptions),
  ...(cliUrl ? { url: cliUrl } : {}),
});

export default AppDataSource;