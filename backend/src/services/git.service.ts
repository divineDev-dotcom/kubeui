import axios from 'axios';
import { Crypto } from '../utils/crypto.js';
import { PrismaService } from './prisma.service.js';
import { config } from '../config/index.js';

export interface Repository {
  id: string;
  workspaceId: string;
  name: string;
  url: string;
  provider: string; // 'github' | 'gitlab'
  branch: string;
  manifestPath?: string;
  encryptedToken?: string;
  createdAt: Date;
}

const ALLOWED_GIT_DOMAINS = ['github.com', 'gitlab.com'];
const MAX_FILE_SIZE = 1024 * 1024; // 1MB

/**
 * Production-ready GitService for Phase 8.
 * Replaces legacy JSON storage with Prisma/PostgreSQL.
 */
export class GitService {
  private static prisma = PrismaService.getInstance();

  static validateUrl(url: string) {
    try {
      const parsed = new URL(url);
      if (!ALLOWED_GIT_DOMAINS.includes(parsed.hostname)) {
        throw new Error(`Invalid repository domain: ${parsed.hostname}. Only GitHub and GitLab are allowed.`);
      }
    } catch (e: any) {
      throw new Error(`Invalid repository URL: ${e.message}`);
    }
  }

  /**
   * Lists all repositories for a workspace.
   */
  static async listRepos(workspaceId: string): Promise<Repository[]> {
    return await this.prisma.repository.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' }
    }) as any;
  }

  /**
   * Saves or updates a repository.
   */
  static async saveRepo(data: {
    workspaceId: string;
    name: string;
    url: string;
    provider: string;
    branch: string;
    manifestPath?: string;
    token?: string;
  }): Promise<Repository> {
    this.validateUrl(data.url);

    const encryptedToken = data.token ? Crypto.encrypt(data.token) : undefined;

    const repo = await this.prisma.repository.create({
      data: {
        workspaceId: data.workspaceId,
        name: data.name,
        url: data.url,
        provider: data.provider,
        branch: data.branch,
        manifestPath: data.manifestPath,
        encryptedToken
      }
    });

    return repo as any;
  }

  /**
   * Deletes a repository (Scoped to Workspace).
   */
  static async deleteRepo(id: string, workspaceId: string): Promise<void> {
    await this.prisma.repository.deleteMany({
      where: { id, workspaceId }
    });
  }

  /**
   * Fetches the file tree from GitHub API.
   */
  static async getFileTree(repoId: string, workspaceId: string, branch?: string): Promise<any[]> {
    const repo = await this.prisma.repository.findFirst({
        where: { id: repoId, workspaceId }
    });
    
    if (!repo) throw new Error('Repository not found or access denied');
    
    const token = repo.encryptedToken ? Crypto.decrypt(repo.encryptedToken) : null;
    
    const [owner, name] = repo.url.replace('https://github.com/', '').split('/');
    const targetBranch = branch || repo.branch;

    const res = await axios.get(
      `https://api.github.com/repos/${owner}/${name}/git/trees/${targetBranch}?recursive=1`,
      {
        headers: token ? { Authorization: `token ${token}` } : {},
      }
    );

    return res.data.tree
      .filter((file: any) => {
          const isYaml = file.type === 'blob' && (file.path.endsWith('.yaml') || file.path.endsWith('.yml'));
          const isManifestDir = !repo.manifestPath || file.path.startsWith(repo.manifestPath.replace(/^\//, ''));
          const isHidden = file.path.split('/').some((part: string) => part.startsWith('.'));
          return isYaml && isManifestDir && !isHidden;
      })
      .map((file: any) => ({
        path: file.path,
        sha: file.sha,
        url: file.url
      }));
  }

  /**
   * Fetches specific file content from GitHub.
   */
  static async getFileContent(repoId: string, workspaceId: string, filePath: string): Promise<string> {
    const repo = await this.prisma.repository.findFirst({
        where: { id: repoId, workspaceId }
    });
    
    if (!repo) throw new Error('Repository not found or access denied');

    if (filePath.split('/').some(part => part.startsWith('.'))) {
        throw new Error('Access to hidden files or directories is forbidden.');
    }

    const token = repo.encryptedToken ? Crypto.decrypt(repo.encryptedToken) : null;
    const [owner, name] = repo.url.replace('https://github.com/', '').split('/');

    const res = await axios.get(
      `https://api.github.com/repos/${owner}/${name}/contents/${filePath}?ref=${repo.branch}`,
      {
        headers: {
          Accept: 'application/vnd.github.v3.raw',
          ...(token ? { Authorization: `token ${token}` } : {}),
        },
        maxContentLength: MAX_FILE_SIZE,
      }
    );

    return res.data;
  }
}
