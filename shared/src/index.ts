export interface Cluster {
  id: string;
  name: string;
  context: string;
  health: 'healthy' | 'unhealthy' | 'unknown';
  status: 'active' | 'error' | 'unknown';
  version?: string;
  nodeCount?: number;
  namespaceCount?: number;
  lastChecked?: string;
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
  timestamp: string;
  userId: string;
  action: string;
  resource: {
    kind: string;
    name: string;
    namespace?: string;
    clusterId: string;
  };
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
