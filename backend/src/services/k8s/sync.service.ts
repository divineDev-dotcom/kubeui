import * as k8s from '@kubernetes/client-node';
import * as diff from 'diff';
import { GitService } from '../git.service.js';
import { BatchValidationService } from './validation.service.js';
import { ApplyResult } from '@kubeui/shared';

export interface SyncStatus {
  isSynced: boolean;
  diff?: string;
  action: 'create' | 'update' | 'delete' | 'unchanged';
  validation?: { isValid: boolean; results: ApplyResult[] };
  sourceCommit?: string;
}

export class SyncService {
  /**
   * Compares Git manifests with cluster state and performs batch validation
   */
  static async checkSyncStatus(
    repoId: string,
    ownerId: string,
    filePath: string,
    clusterId: string,
    namespace: string,
    k8sApi: { kc: k8s.KubeConfig }
  ): Promise<SyncStatus> {
    const gitYaml = await GitService.getFileContent(repoId, ownerId, filePath);
    const clientGeneric = k8sApi.kc.makeApiClient(k8s.KubernetesObjectApi);
    
    // 0. Load Specs
    const specs = k8s.loadAllYaml(gitYaml).filter(s => s && s.kind && s.metadata);
    if (specs.length === 0) throw new Error('No valid manifests found in Git file.');

    // 1. Batch Validation (Sync-or-Fail)
    const validation = await BatchValidationService.validateBatch(specs, namespace, k8sApi);

    // 2. High-fidelity comparison for the first spec (simplified for UI)
    const spec = specs[0];
    spec.metadata.namespace = namespace;

    let current: any;
    try {
      const res = await clientGeneric.read(spec);
      current = res.body;
    } catch (e) {
      current = null;
    }

    if (!current) {
      return { 
          isSynced: false, 
          action: 'create', 
          validation,
          diff: 'Resource will be created.' 
      };
    }

    // 3. Diff via SSA-simulated Patch
    const options = { headers: { 'Content-type': 'application/apply-patch+yaml' } };
    const resDryRun = await (clientGeneric as any).patch(spec, 'All', undefined, 'kubeui', true, options);
    
    const currentYaml = k8s.dumpYaml(current);
    const proposedYaml = k8s.dumpYaml(resDryRun.body);

    const patch = diff.createTwoFilesPatch(
      `${spec.kind}/${spec.metadata.name} (Live Cluster)`,
      `${spec.kind}/${spec.metadata.name} (Git Source)`,
      currentYaml,
      proposedYaml
    );

    // Filter out systemic noise for sync detection
    const isSynced = currentYaml.trim() === proposedYaml.trim();

    return {
      isSynced,
      action: isSynced ? 'unchanged' : 'update',
      diff: patch,
      validation,
    };
  }
}
