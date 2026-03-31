import * as k8s from '@kubernetes/client-node';
import fs from 'node:fs/promises';
import path from 'node:path';
import { encrypt, decrypt } from './encryption.js';

const KUBECONFIG_DIR = path.join(process.cwd(), 'storage', 'kubeconfigs');

export class KubeConfigManager {
  public static async saveKubeConfig(clusterId: string, content: string): Promise<void> {
    await fs.mkdir(KUBECONFIG_DIR, { recursive: true });
    
    // Encrypt the content
    const { encrypted, iv, authTag } = encrypt(content);
    
    // Store encrypted data
    const dataPath = path.join(KUBECONFIG_DIR, `${clusterId}.enc`);
    await fs.writeFile(dataPath, encrypted);
    
    // Store metadata separately
    const metaPath = path.join(KUBECONFIG_DIR, `${clusterId}.meta`);
    await fs.writeFile(metaPath, JSON.stringify({ iv, authTag }));
  }

  public static async deleteKubeConfig(clusterId: string): Promise<void> {
    const dataPath = path.join(KUBECONFIG_DIR, `${clusterId}.enc`);
    const metaPath = path.join(KUBECONFIG_DIR, `${clusterId}.meta`);
    await fs.unlink(dataPath).catch(() => {});
    await fs.unlink(metaPath).catch(() => {});
  }

  public static async loadKubeConfig(clusterId: string): Promise<k8s.KubeConfig> {
    const dataPath = path.join(KUBECONFIG_DIR, `${clusterId}.enc`);
    const metaPath = path.join(KUBECONFIG_DIR, `${clusterId}.meta`);
    
    const encrypted = await fs.readFile(dataPath, 'utf-8');
    const { iv, authTag } = JSON.parse(await fs.readFile(metaPath, 'utf-8'));
    
    const decrypted = decrypt(encrypted, iv, authTag);
    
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
