import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "@upstash/redis";
import { ICacheService } from "@/providers/cache/cache.interface";

@Injectable()
export class UpstashCacheService implements ICacheService {
  private readonly logger = new Logger(UpstashCacheService.name);
  private readonly client: Redis | null = null;

  constructor(private readonly configService: ConfigService) {
    const url = this.configService.get<string>("UPSTASH_REDIS_REST_URL");
    const token = this.configService.get<string>("UPSTASH_REDIS_REST_TOKEN");

    if (url && token) {
      this.client = new Redis({ url, token });
      this.logger.log("Upstash Redis cache initialized (HTTP REST)");
    } else {
      this.logger.warn(
        "UPSTASH_REDIS_REST_URL/TOKEN not set — running in direct DB mode",
      );
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.client) return null;
    try {
      const value = await this.client.get<T>(key);
      return value ?? null;
    } catch (err) {
      this.logger.warn(`Cache GET failed (${key}): ${(err as Error).message}`);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds = 1800): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.set(key, value, { ex: ttlSeconds });
    } catch (err) {
      this.logger.warn(`Cache SET failed (${key}): ${(err as Error).message}`);
    }
  }

  async del(key: string): Promise<void> {
    if (!this.client) return;
    try {
      await this.client.del(key);
    } catch (err) {
      this.logger.warn(`Cache DEL failed (${key}): ${(err as Error).message}`);
    }
  }

  async incr(key: string): Promise<number> {
    if (!this.client) return 1;
    try {
      return await this.client.incr(key);
    } catch (err) {
      this.logger.warn(`Cache INCR failed (${key}): ${(err as Error).message}`);
      return 1;
    }
  }
}