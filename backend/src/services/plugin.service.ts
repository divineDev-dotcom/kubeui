import fs from 'node:fs/promises';
import path from 'node:path';

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  entryPoint: string; // The UI component file or bundle
  permissions: string[];
}

const PLUGINS_DIR = path.join(process.cwd(), 'plugins');

const ALLOWED_PERMISSIONS = ['metrics:read', 'logs:read', 'resource:read'];

export class PluginService {
  private static plugins: PluginManifest[] = [];

  static async init() {
    await this.ensurePluginDir();
    await this.loadPlugins();
  }

  private static async ensurePluginDir() {
    try {
      await fs.access(PLUGINS_DIR);
    } catch {
      await fs.mkdir(PLUGINS_DIR, { recursive: true });
    }
  }

  /**
   * Validates a plugin manifest against strict security rules
   */
  private static validateManifest(manifest: any): PluginManifest {
    if (!manifest.id || !manifest.name || !manifest.entryPoint) {
        throw new Error('Missing core manifest fields');
    }
    
    // Explicitly reject dangerous permissions
    const requested = manifest.permissions || [];
    const forbidden = requested.filter((p: string) => !ALLOWED_PERMISSIONS.includes(p));
    
    if (forbidden.length > 0) {
        throw new Error(`Plugin ${manifest.id} requested forbidden permissions: ${forbidden.join(', ')}`);
    }

    return manifest as PluginManifest;
  }

  static async loadPlugins() {
    try {
      const entries = await fs.readdir(PLUGINS_DIR, { withFileTypes: true });
      const manifestList: PluginManifest[] = [];

      for (const entry of entries) {
        if (entry.isDirectory()) {
          const manifestPath = path.join(PLUGINS_DIR, entry.name, 'manifest.json');
          try {
            const data = await fs.readFile(manifestPath, 'utf-8');
            const rawManifest = JSON.parse(data);
            const verified = this.validateManifest(rawManifest);
            manifestList.push(verified);
          } catch (err: any) {
            console.error(`[Plugin] REJECTED ${entry.name}:`, err.message);
          }
        }
      }

      this.plugins = manifestList;
      console.log(`[Plugin] Registered ${this.plugins.length} secure plugins.`);
    } catch (err) {
      console.error('[Plugin] Load failed:', err);
    }
  }

  static async list(): Promise<PluginManifest[]> {
    return this.plugins;
  }

  static async getPluginContent(id: string, file: string): Promise<string> {
    const plugin = this.plugins.find(p => p.id === id);
    if (!plugin) throw new Error('Plugin not found');

    const filePath = path.join(PLUGINS_DIR, id, file);
    // Security check: simple path traversal prevention
    const relative = path.relative(PLUGINS_DIR, filePath);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error('Access denied');
    }

    return fs.readFile(filePath, 'utf-8');
  }
}
