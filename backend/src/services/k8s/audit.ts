import pino from 'pino';
import path from 'path';
import { AuditEntry } from '@kubeui/shared';
import { v4 as uuidv4 } from 'uuid';

class AuditLogger {
  private logger: pino.Logger;

  constructor() {
    const logPath = path.join(process.cwd(), 'storage', 'audit.log');
    this.logger = pino(
      {
        level: 'info',
        base: undefined,
      },
      pino.destination(logPath)
    );
  }

  public log(entry: Omit<AuditEntry, 'id' | 'timestamp' | 'userId'>) {
    const fullEntry: AuditEntry = {
      ...entry,
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      userId: 'system', // TODO: In Phase 4, use actual user ID from auth info
    };
    this.logger.info(fullEntry);
  }

  public logApply(clusterId: string, kind: string, name: string, namespace: string | undefined, success: boolean, details?: string) {
    this.log({
      action: 'apply',
      resource: {
        kind,
        name,
        namespace,
        clusterId,
      },
      status: success ? 'success' : 'failure',
      details,
    });
  }

  public logDryRun(clusterId: string, kind: string, name: string, namespace: string | undefined, success: boolean, details?: string) {
    this.log({
      action: 'dry-run',
      resource: {
        kind,
        name,
        namespace,
        clusterId,
      },
      status: success ? 'success' : 'failure',
      details,
    });
  }
}

export const auditLogger = new AuditLogger();
