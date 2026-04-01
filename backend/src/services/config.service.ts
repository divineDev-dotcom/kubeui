import { PrismaService } from './prisma.service.js';
import { decrypt } from '../utils/crypto.js';
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Production-ready Configuration Service.
 * Resolves settings in priority:
 * 1. Database overridden settings (optional, dynamic)
 * 2. Environment variables (.env)
 * 3. Defaults
 */
export class ConfigService {
  private static instance: ConfigService;
  private envConfig: any;
  private dbOverrides: Map<string, string> = new Map();

  private constructor() {
    this.loadEnv();
  }

  public static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  /**
   * Load and validate environment variables using Zod.
   */
  private loadEnv() {
    const envSchema = z.object({
      PORT: z.string().default('3001').transform(Number),
      NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
      DATABASE_URL: z.string(),
      REDIS_URL: z.string().default('redis://localhost:6379'),
      MASTER_ENCRYPTION_KEY: z.string().min(32),
      JWT_SECRET: z.string().min(32),
      JWT_REFRESH_SECRET: z.string().min(32),
      LOG_LEVEL: z.enum(['info', 'debug', 'error', 'warn']).default('info'),
      GEMINI_API_KEY: z.string().optional(),
    });

    try {
      this.envConfig = envSchema.parse(process.env);
    } catch (err: any) {
      console.error('❌ Configuration Error: Missing or invalid environment variables:');
      console.error(err.message);
      process.exit(1);
    }
  }

  /**
   * Loads overrides from the database. Call this after Prisma is initialized.
   */
  public async loadFromDb(): Promise<void> {
    try {
      const prisma = PrismaService.getInstance();
      const settings = await prisma.setting.findMany();
      
      settings.forEach(s => {
        let value = s.value;
        if (s.isEncrypted) {
          try {
            value = decrypt(value); // Uses the master key and new bundled format
          } catch (e) {
            console.warn(`⚠️ Failed to decrypt setting "${s.key}". Using raw value.`);
          }
        }
        this.dbOverrides.set(s.key, value);
      });
    } catch (err) {
      console.warn('⚠️ Could not load config from database. Falling back to environment defaults.');
    }
  }

  /**
   * Retrieves a configuration value.
   */
  public get<T = any>(key: string): T {
    // 1. Check DB Overrides
    if (this.dbOverrides.has(key)) {
      return this.dbOverrides.get(key) as unknown as T;
    }

    // 2. Check ENV Config
    if (key in this.envConfig) {
      return this.envConfig[key];
    }

    // 3. Check raw process.env (fallback for unvalidated keys)
    return process.env[key] as unknown as T;
  }

  /**
   * Utility to check if in production.
   */
  public isProduction(): boolean {
    return this.get('NODE_ENV') === 'production';
  }
}

// Export a singleton instance for convenience
export const config = ConfigService.getInstance();
