import { Cluster } from '@kubeui/shared';
import { KubeConfigManager } from './kubeconfig.js';
import * as k8s from '@kubernetes/client-node';
import { PrismaService } from '../prisma.service.js';

export class ClusterRegistry {
  private static instance: ClusterRegistry;
  private prisma = PrismaService.getInstance();

  private constructor() {}

  public static async getInstance(): Promise<ClusterRegistry> {
    if (!ClusterRegistry.instance) {
      ClusterRegistry.instance = new ClusterRegistry();
    }
    return ClusterRegistry.instance;
  }

  /**
   * Lists all clusters within a specific workspace.
   */
  public async list(workspaceId: string): Promise<Cluster[]> {
    const list = await this.prisma.cluster.findMany({
      where: { workspaceId }
    });
    return list as unknown as Cluster[];
  }

  /**
   * Retrieves a specific cluster by ID.
   */
  public async get(id: string): Promise<Cluster | undefined> {
    const cluster = await this.prisma.cluster.findUnique({
      where: { id }
    });
    return (cluster as unknown as Cluster) || undefined;
  }

  /**
   * Adds a new cluster to the registry and workspace.
   */
  public async add(cluster: Cluster, workspaceId: string): Promise<void> {
    if (!cluster.workspaceId || cluster.workspaceId !== workspaceId) {
        throw new Error('Workspace mismatch or invalid workspaceId on cluster registration');
    }

    await this.prisma.cluster.upsert({
      where: { id: cluster.id },
      update: {
        name: cluster.name,
        context: cluster.context,
        prometheusUrl: cluster.prometheusUrl,
      },
      create: {
        id: cluster.id,
        workspaceId: cluster.workspaceId,
        name: cluster.name,
        context: cluster.context,
        prometheusUrl: cluster.prometheusUrl,
      }
    });

    // Trigger health check in background
    this.refreshHealth(cluster.id).catch(console.error);
  }

  /**
   * Removes a cluster from the registry.
   */
  public async remove(id: string, workspaceId: string): Promise<void> {
    await this.prisma.cluster.delete({
      where: { id, workspaceId }
    });
  }

  /**
   * Performs a health check and updates cluster metadata in the database.
   */
  public async refreshHealth(id: string): Promise<void> {
    const cluster = await this.get(id);
    if (!cluster) return;

    try {
      const kc = await KubeConfigManager.loadKubeConfig(id);
      kc.setCurrentContext(cluster.context);
      const coreApi = kc.makeApiClient(k8s.CoreV1Api);
      const versionApi = kc.makeApiClient(k8s.VersionApi);

      const [versionResult, nodesResult, nsResult] = await Promise.all([
        versionApi.getCode(),
        coreApi.listNode(),
        coreApi.listNamespace(),
      ]);

      await this.prisma.cluster.update({
        where: { id },
        data: {
          status: 'active',
          health: 'healthy',
          version: (versionResult as any).gitVersion,
          nodeCount: (nodesResult as any).items?.length || 0,
          namespaceCount: (nsResult as any).items?.length || 0,
          lastChecked: new Date()
        }
      });

    } catch (error) {
      await this.prisma.cluster.update({
        where: { id },
        data: {
            status: 'error',
            health: 'unhealthy',
            lastChecked: new Date()
        }
      });
    }
  }
}
