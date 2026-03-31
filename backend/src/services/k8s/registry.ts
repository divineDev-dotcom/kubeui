import fs from 'node:fs/promises';
import path from 'node:path';
import { Cluster } from '@kubeui/shared';
import { KubeConfigManager } from './kubeconfig.js';
import * as k8s from '@kubernetes/client-node';

const STORAGE_DIR = path.join(process.cwd(), 'storage');
const CLUSTERS_FILE = path.join(STORAGE_DIR, 'clusters.json');

export class ClusterRegistry {
  private static instance: ClusterRegistry;
  private clusters: Map<string, Cluster> = new Map();

  private constructor() {}

  public static async getInstance(): Promise<ClusterRegistry> {
    if (!ClusterRegistry.instance) {
      ClusterRegistry.instance = new ClusterRegistry();
      await ClusterRegistry.instance.load();
    }
    return ClusterRegistry.instance;
  }

  private async load(): Promise<void> {
    try {
      await fs.mkdir(STORAGE_DIR, { recursive: true });
      const data = await fs.readFile(CLUSTERS_FILE, 'utf-8');
      const list: Cluster[] = JSON.parse(data);
      list.forEach(c => this.clusters.set(c.id, c));
    } catch (error) {
      this.clusters = new Map();
    }
  }

  private async save(): Promise<void> {
    const list = Array.from(this.clusters.values());
    await fs.writeFile(CLUSTERS_FILE, JSON.stringify(list, null, 2));
  }

  public async list(): Promise<Cluster[]> {
    return Array.from(this.clusters.values());
  }

  public async get(id: string): Promise<Cluster | undefined> {
    return this.clusters.get(id);
  }

  public async add(cluster: Cluster): Promise<void> {
    this.clusters.set(cluster.id, cluster);
    await this.save();
    // Trigger health check in background
    this.refreshHealth(cluster.id).catch(console.error);
  }

  public async remove(id: string): Promise<void> {
    this.clusters.delete(id);
    await this.save();
  }

  public async refreshHealth(id: string): Promise<void> {
    const cluster = this.clusters.get(id);
    if (!cluster) return;

    try {
      const kc = await KubeConfigManager.loadKubeConfig(id);
      kc.setCurrentContext(cluster.context);
      const coreApi = kc.makeApiClient(k8s.CoreV1Api);
      const versionApi = kc.makeApiClient(k8s.VersionApi);

      // 1.x logic: Results are the objects themselves
      const [versionResult, nodesResult, nsResult] = await Promise.all([
        versionApi.getCode(),
        coreApi.listNode(),
        coreApi.listNamespace(),
      ]);

      cluster.status = 'active';
      cluster.version = (versionResult as any).gitVersion;
      cluster.nodeCount = (nodesResult as any).items?.length || 0;
      cluster.namespaceCount = (nsResult as any).items?.length || 0;
      cluster.lastChecked = new Date().toISOString();

    } catch (error) {
      cluster.status = 'error';
    }

    this.clusters.set(id, cluster);
    await this.save();
  }
}
