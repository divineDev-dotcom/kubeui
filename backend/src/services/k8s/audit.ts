import { AuditEntry, SecurityResource } from '@kubeui/shared';
import { PrismaService } from '../prisma.service.js';

export class AuditService {
  private static prisma = PrismaService.getInstance();

  /**
   * Logs a security or operational event to the database.
   */
  static async log(params: {
    workspaceId: string;
    userId: string;
    username: string;
    action: string;
    resourceType: SecurityResource;
    resourceName?: string;
    namespace?: string;
    clusterId?: string;
    status: 'success' | 'failure';
    details?: string;
  }) {
    await this.prisma.auditLog.create({
      data: {
        workspaceId: params.workspaceId,
        userId: params.userId,
        username: params.username,
        action: params.action,
        resourceType: params.resourceType,
        resourceName: params.resourceName,
        namespace: params.namespace,
        clusterId: params.clusterId,
        status: params.status,
        details: params.details,
      }
    });
    
    // Also log to console for visibility
    const color = params.status === 'success' ? '\x1b[32m' : '\x1b[31m';
    console.log(`[AUDIT][${params.workspaceId}] ${color}${params.status.toUpperCase()}\x1b[0m ${params.username} -> ${params.action} on ${params.resourceType}/${params.resourceName || '*'}`);
  }

  /**
   * Retrieves audit logs for a specific workspace with pagination.
   */
  static async getLogs(workspaceId: string, limit = 100): Promise<AuditEntry[]> {
    const logs = await this.prisma.auditLog.findMany({
      where: { workspaceId },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });

    return logs.map(l => ({
        ...l,
        timestamp: l.timestamp.toISOString(),
        resourceType: l.resourceType as SecurityResource,
        status: l.status as 'success' | 'failure'
    } as AuditEntry));
  }
}
