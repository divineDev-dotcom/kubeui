import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse, ApplyResult } from '@kubeui/shared';
import { z } from 'zod';
import * as k8s from '@kubernetes/client-node';
import * as diff from 'diff';
import { authorize } from '../middleware/security.middleware.js';
import { AuditService } from '../services/k8s/audit.js';

const applySchema = z.object({
  yaml: z.string(),
  namespace: z.string(),
});

const FORBIDDEN_KINDS = ['ClusterRole', 'ClusterRoleBinding', 'Node'];

const applyRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {

  // Dry-Run Apply
  fastify.post('/api/clusters/:id/apply/dry-run', { preHandler: [authorize('write', 'apply')] }, async (request, reply): Promise<ApiResponse<ApplyResult[]>> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const { yaml: rawYaml, namespace: selectedNamespace } = applySchema.parse(request.body);
    const { kc } = request.k8s;
    const clientGeneric = kc.makeApiClient(k8s.KubernetesObjectApi);
    
    // 0. Format YAML
    const rawSpecs = k8s.loadAllYaml(rawYaml);
    const yaml = k8s.dumpYaml(rawSpecs);
    const specs = k8s.loadAllYaml(yaml);
    const validSpecs = specs.filter(s => s && s.kind && s.metadata);

    const results: ApplyResult[] = [];
    for (const spec of validSpecs) {
      // 1. Safety Filter
      if (FORBIDDEN_KINDS.includes(spec.kind)) {
        results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: `Type '${spec.kind}' is restricted.`, action: 'failed' });
        continue;
      }

      // 2. Namespace Validation
      if (spec.metadata.namespace && spec.metadata.namespace !== selectedNamespace) {
        results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: `Namespace mismatch.`, action: 'failed' });
        continue;
      }
      spec.metadata.namespace = selectedNamespace;

      try {
        let current: any;
        try {
          const res = await clientGeneric.read(spec);
          current = res;
        } catch (e) {
          current = null;
        }

        const options = { headers: { 'Content-type': 'application/apply-patch+yaml' } };
        const resDryRun = await (clientGeneric as any).patch(spec, 'All', undefined, 'kubeui', true, options);

        const currentYaml = current ? k8s.dumpYaml(current) : '';
        const proposedYaml = k8s.dumpYaml(resDryRun);

        results.push({
          success: true,
          kind: spec.kind,
          name: spec.metadata.name,
          namespace: spec.metadata.namespace,
          current: currentYaml,
          proposed: proposedYaml,
          diff: current ? diff.createTwoFilesPatch(
            `${spec.kind}/${spec.metadata.name} (Existing)`,
            `${spec.kind}/${spec.metadata.name} (Result)`,
            currentYaml,
            proposedYaml
          ) : '',
          action: current ? 'configured' : 'created'
        });

      } catch (error: any) {
        const message = error.body?.message || error.message;
        results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: message, action: 'failed' });
      }
    }

    return {
      success: true,
      data: results,
      metadata: { timestamp: new Date().toISOString() },
    };
  });

  // Confirmed Apply (Server Side Apply)
  fastify.post('/api/clusters/:id/apply', { preHandler: [authorize('write', 'apply')] }, async (request, reply): Promise<ApiResponse<ApplyResult[]>> => {
    const user = (request as any).user;
    const { id } = request.params as { id: string };
    const { yaml: rawYaml, namespace: selectedNamespace } = applySchema.parse(request.body);
    const { kc } = request.k8s;
    const clientGeneric = kc.makeApiClient(k8s.KubernetesObjectApi);
    
    const rawSpecs = k8s.loadAllYaml(rawYaml);
    const yaml = k8s.dumpYaml(rawSpecs);
    const specs = k8s.loadAllYaml(yaml);
    const validSpecs = specs.filter(s => s && s.kind && s.metadata);

    const results: ApplyResult[] = [];
    for (const spec of validSpecs) {
      if (FORBIDDEN_KINDS.includes(spec.kind)) {
        results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: 'Forbidden resource kind.', action: 'failed' });
        continue;
      }

      spec.metadata.namespace = spec.metadata.namespace || selectedNamespace;
      if (spec.metadata.namespace !== selectedNamespace) {
        results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: 'Namespace mismatch.', action: 'failed' });
        continue;
      }

      try {
        const options = { headers: { 'Content-type': 'application/apply-patch+yaml' } };
        try {
          await (clientGeneric as any).patch(spec, undefined, undefined, 'kubeui', true, options);
        } catch (patchError: any) {
          const legacyOptions = { headers: { 'Content-type': 'application/strategic-merge-patch+json' } };
          await (clientGeneric as any).patch(spec, undefined, undefined, 'kubeui', true, legacyOptions);
        }
        
        results.push({ success: true, kind: spec.kind, name: spec.metadata.name, namespace: spec.metadata.namespace, action: 'configured' });

        await AuditService.log({
          workspaceId: user.workspaceId,
          userId: user.id,
          username: user.username,
          action: 'apply_yaml',
          resourceType: 'apply',
          resourceName: spec.metadata.name,
          namespace: spec.metadata.namespace,
          clusterId: id,
          status: 'success'
        });

      } catch (error: any) {
        const message = error.body?.message || error.message;
        results.push({ success: false, kind: spec.kind, name: spec.metadata.name, error: message, action: 'failed' });
        
        await AuditService.log({
          workspaceId: user.workspaceId,
          userId: user.id,
          username: user.username,
          action: 'apply_yaml',
          resourceType: 'apply',
          resourceName: spec.metadata.name,
          namespace: spec.metadata.namespace,
          clusterId: id,
          status: 'failure',
          details: message
        });
      }
    }

    return {
      success: true,
      data: results,
      metadata: { timestamp: new Date().toISOString() },
    };
  });
};

export default applyRoutes;
