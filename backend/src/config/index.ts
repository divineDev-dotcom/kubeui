import { config as configService } from '../services/config.service.js';

/**
 * Configuration Bridge for Phase 8.
 * Exports the singleton ConfigService instance for system-wide use.
 */
export const config = {
  ...configService['envConfig'], // Spread validated env vars
  get: (key: string) => configService.get(key),
  isProduction: () => configService.isProduction(),
  COOKIE_SECRET: process.env.COOKIE_SECRET || 'cookie_signing_secret_should_be_long_too_!!',
};
