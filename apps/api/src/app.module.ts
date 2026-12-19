import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { EventEmitterModule } from "@nestjs/event-emitter";
import global_config from "@/config/global_config";
import { PostgresDatabaseProviderModule } from "@/providers/database/postgres/provider.module";
import { CatalogModule } from "@/src/modules/catalog/catalog.module";
import { IngestionModule } from "@/modules/ingestion/ingestion.module";
import { PcBuilderModule } from "@/src/modules/pc-builder/presentation/pc-builder.module";
import { AppController } from "@/src/app.controller";
import { AppService } from "@/src/app.service";
import { MatchingModule } from "@/modules/matching/matching.module";
import { CacheModule } from "@/providers/cache/cache.module";
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [global_config],
    }),
    EventEmitterModule.forRoot(),
    PostgresDatabaseProviderModule,
    CatalogModule,
    IngestionModule,
    MatchingModule,
    PcBuilderModule,
    CacheModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}