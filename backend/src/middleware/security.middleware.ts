import { FastifyReply, FastifyRequest } from 'fastify';
import { UserRole, SecurityAction, SecurityResource } from '@kubeui/shared';
import { AuthService } from '../services/auth.service.js';
import { UserService } from '../services/user.service.js';
import { ClusterRegistry } from '../services/k8s/registry.js';
import { GitService } from '../services/git.service.js';

/**
 * RBAC Permission Table
 */
/**
 * RBAC Permission Table (Hardened for Phase 7 Corrections)
 */
const ROLE_PERMISSIONS: Record<UserRole, Partial<Record<SecurityResource, SecurityAction[]>>> = {
  Admin: {
    pod: ['read', 'write', 'exec'],
    node: ['read', 'write'],
    deployment: ['read', 'write'],
    service: ['read', 'write'],
    namespace: ['read', 'write'],
    cluster: ['read', 'write', 'admin'],
    metrics: ['read'],
    apply: ['write'],
    exec: ['exec'],
    logs: ['read'],
    ai_session: ['read', 'write']
  },
  Member: {
    pod: ['read', 'write', 'exec'],
    deployment: ['read', 'write'],
    service: ['read', 'write'],
    namespace: ['read'],
    metrics: ['read'],
    apply: ['write'],
    exec: ['exec'],
    logs: ['read'],
    ai_session: ['read', 'write']
  },
  Viewer: {
    pod: ['read'],
    node: ['read'],
    deployment: ['read'],
    service: ['read'],
    namespace: ['read'],
    metrics: ['read'],
    logs: ['read'],
    ai_session: ['read']
  }
};

/**
 * Authentication Middleware (Strict Workspace Enforcement)
 */
export const authenticate = async (request: FastifyRequest, reply: FastifyReply) => {
  const accessToken = request.cookies['kubeui_access_token'];
  
  if (!accessToken) {
    return reply.status(401).send({ success: false, error: { code: 'AUTH_REQUIRED', message: 'Authentication required' } });
  }

  try {
      const payload = AuthService.verifyAccessToken(accessToken);
      if (!payload || !payload.workspaceId) {
        return reply.status(401).send({ success: false, error: { code: 'SESSION_EXPIRED', message: 'Session expired or invalid' } });
      }

      // 1. Fetch current user state to verify workspace mapping
      const user = await UserService.findById(payload.sub);
      if (!user || user.workspaceId !== payload.workspaceId) {
        return reply.status(401).send({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User access mismatch' } });
      }

      // 2. Attach user with verified workspaceId to request
      (request as any).user = user;
  } catch (err) {
      return reply.status(401).send({ success: false, error: { code: 'AUTH_INVALID', message: 'Authentication failed' } });
  }
};

/**
 * Authorization Middleware (RBAC + Absolute Workspace Boundary)
 */
export const authorize = (action: SecurityAction, resource: SecurityResource) => {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    if (!user || !user.workspaceId) return reply.status(403).send({ success: false, error: { message: 'Workspace context missing' } });

    // 1. RBAC Check (Admin / Member / Viewer)
    const rolePerms = ROLE_PERMISSIONS[user.role as UserRole];
    if (!rolePerms) return reply.status(403).send({ success: false, error: { message: 'Invalid role' } });

    const allowedActions = rolePerms[resource] || [];

    if (!allowedActions.includes(action)) {
      return reply.status(403).send({ 
        success: false, 
        error: { code: 'FORBIDDEN', message: `Insufficient permissions: ${action} on ${resource}` } 
      });
    }

    // 2. Resource Ownership (Absolute Isolation)
    const { clusterId, id, repoId } = (request.params as any) || {};
    const effectiveClusterId = clusterId || id;

    // MANDATORY: If a cluster context is provided, verify it belongs to this workspace
    if (effectiveClusterId) {
        const registry = await ClusterRegistry.getInstance();
        const cluster = await registry.get(effectiveClusterId);
        
        if (!cluster || cluster.workspaceId !== user.workspaceId) {
            return reply.status(403).send({ 
                success: false, 
                error: { message: 'Cluster context invalid or access denied in this workspace' } 
            });
        }
    }

    // MANDATORY: If a repository context is provided, verify it belongs to this workspace
    if (repoId) {
        const repos = await GitService.listRepos(user.workspaceId);
        if (!repos.find(r => r.id === repoId)) {
            return reply.status(403).send({ 
                success: false, 
                error: { message: 'Repository context invalid or access denied in this workspace' } 
            });
        }
    }

    // 3. Member-specific constraints
    if (user.role === 'Member' && action === 'write') {
      const namespace = (request.body as any)?.namespace || (request.query as any)?.namespace;
      if (namespace === 'kube-system') {
        return reply.status(403).send({ success: false, error: { message: 'Members cannot modify the management namespace (kube-system)' } });
      }
    }
  };
};
