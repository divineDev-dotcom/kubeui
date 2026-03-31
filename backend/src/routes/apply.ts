import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import { z } from 'zod';
import * as k8s from '@kubernetes/client-node';
import * as diff from 'diff';

const applySchema = z.object({
  yaml: z.string(),
  namespace: z.string().optional(),
});

const applyRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {

  // Dry-Run Apply
  fastify.post('/api/clusters/:id/apply/dry-run', async (request, reply): Promise<ApiResponse> => {
    const { yaml, namespace } = applySchema.parse(request.body);
    const { kc } = request.k8s;
    const clientGeneric = kc.makeApiClient(k8s.KubernetesObjectApi);
    
    // Parse YAML to JS Object
    const specs = k8s.loadAllYaml(yaml);
    const validSpecs = specs.filter(s => s && s.kind && s.metadata);

    const results = [];
    for (const spec of validSpecs) {
      if (namespace && spec.metadata && !spec.metadata.namespace) {
        spec.metadata.namespace = namespace;
      }

      try {
        // Fetch current version to perform diff
        let current;
        try {
          const res = await clientGeneric.read(spec);
          current = res;
        } catch (e) {
          current = null;
        }

        // Perform Dry Run
        const resDryRun = await clientGeneric.create(spec, 'All');
        results.push({
          success: true,
          kind: spec.kind,
          name: spec.metadata.name,
          current: current ? k8s.dumpYaml(current) : '',
          proposed: k8s.dumpYaml(resDryRun),
          diff: current ? diff.createTwoFilesPatch(
            `${spec.kind}/${spec.metadata.name} (Current)`,
            `${spec.kind}/${spec.metadata.name} (Proposed)`,
            k8s.dumpYaml(current),
            k8s.dumpYaml(resDryRun)
          ) : '',
        });
      } catch (error: any) {
        results.push({
          success: false,
          kind: spec.kind,
          name: spec.metadata.name,
          error: error.body?.message || error.message,
        });
      }
    }

    return {
      success: true,
      data: results,
      metadata: { timestamp: new Date().toISOString() },
    };
  });

  // Confirmed Apply (Server Side Apply)
  fastify.post('/api/clusters/:id/apply', async (request, reply): Promise<ApiResponse> => {
    const { yaml, namespace } = applySchema.parse(request.body);
    const { kc } = request.k8s;
    const clientGeneric = kc.makeApiClient(k8s.KubernetesObjectApi);
    
    const specs = k8s.loadAllYaml(yaml);
    const validSpecs = specs.filter(s => s && s.kind && s.metadata);

    const results = [];
    for (const spec of validSpecs) {
      if (namespace && spec.metadata && !spec.metadata.namespace) {
        spec.metadata.namespace = namespace;
      }

      try {
        // Use Server-Side Apply (field-manager required)
        const options = { headers: { 'Content-type': 'application/apply-patch+yaml' } };
        
        // We need to check if it exists to decide on patch vs create, 
        // or just use patch with server-side-apply which handles both.
        // For patch to handle creation, we must use patch with force: true and fieldManager.
        
        // @ts-ignore - strategicMergePatch exists but KubernetesObjectApi handles it via generic patch
        await clientGeneric.patch(spec, undefined, undefined, 'kubeui-manager', true, options);
        
        results.push({
          success: true,
          kind: spec.kind,
          name: spec.metadata.name,
        });
      } catch (error: any) {
        results.push({
          success: false,
          kind: spec.kind,
          name: spec.metadata.name,
          error: error.body?.message || error.message,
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
