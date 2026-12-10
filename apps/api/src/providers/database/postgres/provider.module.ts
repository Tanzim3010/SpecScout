import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { dataSourceOptions } from "@/config/database.config";

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const runtimeUrl =
          configService.get<string>("DATABASE_URL") ??
          configService.get<string>("DATABASE_URL_UNPOOLED");

        return {
          ...dataSourceOptions,
          ...(runtimeUrl ? { url: runtimeUrl } : {}),
          autoLoadEntities: true,
        };
      },
    }),
  ],
})
export class PostgresDatabaseProviderModule {}