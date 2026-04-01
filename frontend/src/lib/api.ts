import { ApiResponse, KubernetesResource } from '@kubeui/shared';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      credentials: 'include', // Support HttpOnly Refresh Cookies
    });

    if (response.status === 401 && !endpoint.includes('/api/auth/')) {
      window.location.href = '/login';
    }

    if (!response.ok) {
      const errorData = await response.json();
      return {
        success: false,
        error: errorData.error || { message: `Request failed with status ${response.status}` },
        metadata: { timestamp: new Date().toISOString() },
      };
    }

    return await response.json();
  } catch (error: any) {
    return {
      success: false,
      error: { message: error.message || 'An unexpected error occurred.' },
      metadata: { timestamp: new Date().toISOString() },
    };
  }
}

/**
 * Specifically fetch a resource by kind with optional filters.
 */
export async function fetchResources(
  clusterId: string,
  kind: string,
  params: { namespace?: string; labelSelector?: string; limit?: number; continue?: string } = {}
): Promise<ApiResponse<KubernetesResource[]>> {
  const query = new URLSearchParams();
  if (params.namespace) query.append('namespace', params.namespace);
  if (params.labelSelector) query.append('labelSelector', params.labelSelector);
  if (params.limit) query.append('limit', params.limit.toString());
  if (params.continue) query.append('continue', params.continue);

  // New endpoint structure: /api/clusters/:id/:kind
  return apiFetch<KubernetesResource[]>(`/api/clusters/${clusterId}/${kind.toLowerCase()}?${query.toString()}`);
}
