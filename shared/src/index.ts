export interface Cluster {
  id: string;
  workspaceId: string;
  name: string;
  context: string;
  health: 'healthy' | 'unhealthy' | 'unknown';
  status: 'active' | 'error' | 'unknown';
  version?: string;
  nodeCount?: number;
  namespaceCount?: number;
  lastChecked?: string;
  prometheusUrl?: string;
  prometheusAuth?: string;
}

export interface Repository {
  id: string;
  workspaceId: string;
  name: string;
  url: string;
  provider: 'github' | 'gitlab';
  branch: string;
  manifestPath?: string;
  createdAt: string;
}

export interface MetricPoint {
  timestamp: number;
  value: number;
}

export interface MetricSeries {
  name: string;
  labels: Record<string, string>;
  values: MetricPoint[];
}

export interface Widget {
  id: string;
  type: 'line' | 'area' | 'bar' | 'value';
  title: string;
  promql: string;
  width: number;
}

export interface Dashboard {
  id: string;
  workspaceId: string;
  clusterId: string;
  name: string;
  description?: string;
  widgets: Widget[];
  updatedAt: string;
}

export interface ResourceMetadata {
  name: string;
  namespace?: string;
  uid?: string;
  creationTimestamp: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
}

export interface KubernetesResource {
  kind: string;
  apiVersion: string;
  metadata: ResourceMetadata;
  status?: any;
  spec?: any;
}

export type UserRole = 'Admin' | 'Member' | 'Viewer';
export type SecurityAction = 'read' | 'write' | 'exec' | 'admin';
export type SecurityResource = 'pod' | 'node' | 'deployment' | 'service' | 'namespace' | 'cluster' | 'metrics' | 'apply' | 'exec' | 'logs' | 'ai_session';

export interface User {
  id: string;
  username: string;
  role: UserRole;
  workspaceId: string;
  displayName: string;
  createdAt: string;
  lastLoginAt?: string;
  forcePasswordChange: boolean;
}

export interface AISession {
  id: string;
  workspaceId: string;
  userId: string;
  clusterId: string;
  history: any[];
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
    details?: any;
  };
  metadata?: {
    clusterId?: string;
    timestamp: string;
    continue?: string;
  };
}

export interface AuditEntry {
  id: string;
  workspaceId: string;
  timestamp: string;
  userId: string;
  username: string;
  action: string;
  resourceType: SecurityResource;
  resourceName?: string;
  namespace?: string;
  clusterId?: string;
  status: 'success' | 'failure';
  details?: string;
}

export interface ApplyResult {
  success: boolean;
  kind: string;
  name: string;
  namespace?: string;
  current?: string;
  proposed?: string;
  diff?: string;
  error?: string;
  action: 'created' | 'configured' | 'unchanged' | 'failed' | 'deleted';
}
