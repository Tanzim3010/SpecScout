import { Global, Module } from "@nestjs/common";
import { CACHE_SERVICE } from "@/providers/cache/cache.interface";
import { UpstashCacheService } from "@/providers/cache/upstash/upstash-cache.service";

@Global()
@Module({
  providers: [
    {
      provide: CACHE_SERVICE,
      useClass: UpstashCacheService,
    },
  ],
  exports: [CACHE_SERVICE],
})
export class CacheModule {}