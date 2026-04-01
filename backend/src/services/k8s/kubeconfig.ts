import * as k8s from '@kubernetes/client-node';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Crypto } from '../../utils/crypto.js';
import { config } from '../../config/index.js';

const KUBECONFIG_DIR = path.join(process.cwd(), 'storage', 'kubeconfigs');

/**
 * Production-ready KubeConfig Manager for Phase 8.
 * Uses unified Crypto utility with AES-256-GCM.
 */
export class KubeConfigManager {
  private static getMasterKey(): string {
    return (config as any).MASTER_ENCRYPTION_KEY;
  }

  public static async saveKubeConfig(clusterId: string, content: string): Promise<void> {
    await fs.mkdir(KUBECONFIG_DIR, { recursive: true });
    
    // Encrypt the content using standardized bundle format
    const bundle = Crypto.encrypt(content, this.getMasterKey());
    
    // Store as single encrypted file
    const dataPath = path.join(KUBECONFIG_DIR, `${clusterId}.enc`);
    await fs.writeFile(dataPath, bundle);
  }

  public static async deleteKubeConfig(clusterId: string): Promise<void> {
    const dataPath = path.join(KUBECONFIG_DIR, `${clusterId}.enc`);
    await fs.unlink(dataPath).catch(() => {});
  }

  public static async loadKubeConfig(clusterId: string): Promise<k8s.KubeConfig> {
    const dataPath = path.join(KUBECONFIG_DIR, `${clusterId}.enc`);
    const bundle = await fs.readFile(dataPath, 'utf-8');
    
    const decrypted = Crypto.decrypt(bundle, this.getMasterKey());
    
    const kc = new k8s.KubeConfig();
    kc.loadFromString(decrypted);
    return kc;
  }

  public static validateKubeConfig(content: string, contextName?: string): { contexts: string[] } {
    const kc = new k8s.KubeConfig();
    try {
      kc.loadFromString(content);
      const contexts = kc.getContexts().map((c: k8s.Context) => c.name);
      if (contextName && !contexts.includes(contextName)) {
        throw new Error(`Context "${contextName}" not found in kubeconfig`);
      }
      return { contexts };
    } catch (error: any) {
      throw new Error(`Invalid kubeconfig: ${error.message}`);
    }
  }
}
