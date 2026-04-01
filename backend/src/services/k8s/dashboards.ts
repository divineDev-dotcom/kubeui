import { Dashboard } from '@kubeui/shared';
import { PrismaService } from '../prisma.service.js';

export class DashboardRegistry {
  private static instance: DashboardRegistry;
  private prisma = PrismaService.getInstance();

  private constructor() {}

  public static async getInstance(): Promise<DashboardRegistry> {
    if (!DashboardRegistry.instance) {
      DashboardRegistry.instance = new DashboardRegistry();
    }
    return DashboardRegistry.instance;
  }

  /**
   * Lists all dashboards for a specific cluster and workspace.
   */
  public async list(clusterId: string, workspaceId: string): Promise<Dashboard[]> {
    const list = await this.prisma.dashboard.findMany({
      where: { clusterId, workspaceId }
    });
    return list as unknown as Dashboard[];
  }

  /**
   * Retrieves a specific dashboard by ID and workspace.
   */
  public async get(id: string, workspaceId: string): Promise<Dashboard | undefined> {
    const dashboard = await this.prisma.dashboard.findUnique({
      where: { id }
    });

    if (dashboard && dashboard.workspaceId === workspaceId) {
      return dashboard as unknown as Dashboard;
    }
    return undefined;
  }

  /**
   * Saves or updates a dashboard configuration.
   */
  public async saveDashboard(dashboard: Dashboard, workspaceId: string): Promise<void> {
    if (dashboard.workspaceId && dashboard.workspaceId !== workspaceId) {
        throw new Error('Workspace mismatch on dashboard save');
    }

    await this.prisma.dashboard.upsert({
      where: { id: dashboard.id },
      update: {
        name: dashboard.name,
        description: dashboard.description,
        widgets: dashboard.widgets as any,
        updatedAt: new Date()
      },
      create: {
        id: dashboard.id,
        workspaceId: workspaceId,
        clusterId: dashboard.clusterId,
        name: dashboard.name,
        description: dashboard.description,
        widgets: dashboard.widgets as any
      }
    });
  }

  /**
   * Removes a dashboard from the registry.
   */
  public async remove(id: string, workspaceId: string): Promise<void> {
    await this.prisma.dashboard.delete({
      where: { id, workspaceId }
    });
  }
}
