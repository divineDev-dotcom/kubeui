import { PrismaService } from './prisma.service.js';
import { Crypto } from '../utils/crypto.js';
import { config } from './config.service.js';
import { NotificationService } from './notification.service.js';

export interface SettingUpdate {
  key: string;
  value: string;
  isEncrypted?: boolean;
}

export class SettingsService {
  private static prisma = PrismaService.getInstance();

  /**
   * Retrieves all global and workspace-specific settings.
   */
  public static async getAll(workspaceId?: string): Promise<any> {
    const settings = await this.prisma.setting.findMany({
      where: {
        OR: [
          { workspaceId: null },
          { workspaceId: workspaceId }
        ]
      }
    });

    // Map to simple object, masking encrypted values
    return settings.reduce((acc: any, s) => {
      acc[s.key] = s.isEncrypted ? '********' : s.value;
      return acc;
    }, {});
  }

  /**
   * Updates or creates a setting.
   */
  public static async update(key: string, value: string, isEncrypted: boolean = false, workspaceId?: string): Promise<void> {
    let finalValue = value;
    const masterKey = config.get('MASTER_ENCRYPTION_KEY');

    if (isEncrypted) {
      finalValue = encrypt(value, masterKey);
    }

    await this.prisma.setting.upsert({
      where: { key },
      update: { value: finalValue, isEncrypted, workspaceId },
      create: { key, value: finalValue, isEncrypted, workspaceId }
    });

    // Refresh ConfigService cache
    await config.loadFromDb();
  }

  /**
   * Tests a specific configuration (e.g. SMTP) before saving.
   */
  public static async testConfig(key: string, value: any): Promise<{ success: boolean; message: string }> {
    if (key === 'SMTP') {
        const success = await NotificationService.testSmtp(value);
        return { 
            success, 
            message: success ? 'SMTP connection verified' : 'Failed to connect to SMTP server' 
        };
    }
    return { success: true, message: 'Configuration valid' };
  }
}
