import fs from 'node:fs/promises';
import path from 'node:path';
import { AISession } from '@kubeui/shared';

const STORAGE_DIR = path.join(process.cwd(), 'storage');
const SESSIONS_FILE = path.join(STORAGE_DIR, 'ai_sessions.json');

export class AISessionService {
  private static async ensureDir() {
    await fs.mkdir(STORAGE_DIR, { recursive: true });
  }

  static async list(workspaceId: string, userId: string): Promise<AISession[]> {
    await this.ensureDir();
    try {
      const data = await fs.readFile(SESSIONS_FILE, 'utf-8');
      const all: AISession[] = JSON.parse(data);
      return all.filter(s => s.workspaceId === workspaceId && s.userId === userId);
    } catch {
      return [];
    }
  }

  static async save(session: AISession): Promise<void> {
    await this.ensureDir();
    const allData = await fs.readFile(SESSIONS_FILE, 'utf-8').catch(() => '[]');
    const all: AISession[] = JSON.parse(allData);
    
    const index = all.findIndex(s => s.id === session.id);
    if (index >= 0) {
        // Strict Workspace Guard on update
        if (all[index].workspaceId !== session.workspaceId) {
            throw new Error('Workspace mismatch on AI session update');
        }
        all[index] = session;
    } else {
        all.push(session);
    }
    
    await fs.writeFile(SESSIONS_FILE, JSON.stringify(all, null, 2));
  }

  static async delete(id: string, workspaceId: string): Promise<void> {
    const allData = await fs.readFile(SESSIONS_FILE, 'utf-8').catch(() => '[]');
    const all: AISession[] = JSON.parse(allData);
    const filtered = all.filter(s => s.id !== id || s.workspaceId !== workspaceId);
    await fs.writeFile(SESSIONS_FILE, JSON.stringify(filtered, null, 2));
  }
}
