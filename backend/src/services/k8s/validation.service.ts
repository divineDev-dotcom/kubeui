import * as k8s from '@kubernetes/client-node';
import { ApplyResult } from '@kubeui/shared';

export class BatchValidationService {
  /**
   * Validates a batch of manifests via Dry-Run (SSA)
   */
  static async validateBatch(
    specs: any[],
    selectedNamespace: string,
    k8sApi: { kc: k8s.KubeConfig }
  ): Promise<{ isValid: boolean; results: ApplyResult[] }> {
    const clientGeneric = k8sApi.kc.makeApiClient(k8s.KubernetesObjectApi);
    const results: ApplyResult[] = [];
    let isValid = true;

    for (const spec of specs) {
      if (!spec || !spec.kind || !spec.metadata) continue;
      
      // Enforce namespace
      spec.metadata.namespace = spec.metadata.namespace || selectedNamespace;
      if (spec.metadata.namespace !== selectedNamespace) {
          results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: 'Namespace mismatch', action: 'failed' });
          isValid = false;
          continue;
      }

      try {
        const options = { headers: { 'Content-type': 'application/apply-patch+yaml' } };
        // Dry-run patch
        await (clientGeneric as any).patch(spec, 'All', undefined, 'kubeui', true, options);
        
        results.push({ 
            success: true, 
            kind: spec.kind, 
            name: spec.metadata.name, 
            namespace: spec.metadata.namespace, 
            action: 'validated' 
        });
      } catch (error: any) {
        isValid = false;
        const message = error.body?.message || error.message;
        results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: message, action: 'failed' });
      }
    }

    return { isValid, results };
  }
}
