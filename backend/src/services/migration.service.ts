import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from './prisma.service.js';
import { config } from './config.service.js';

const STORAGE_DIR = path.join(process.cwd(), 'storage');
const BACKUP_DIR = path.join(STORAGE_DIR, 'backups');

export class MigrationService {
  private static prisma = PrismaService.getInstance();

  /**
   * Main entry point for data migration.
   * Runs on application startup.
   */
  public static async runMigrations(): Promise<void> {
    const userCount = await this.prisma.user.count();
    
    if (userCount > 0) {
      console.log('✅ Database already initialized. Skipping migration.');
      return;
    }

    console.log('🚀 Initializing Phase 8 Production Database...');
    await this.ensureBackups();

    const migratedData = await this.migrateFromJson();
    
    if (!migratedData) {
      console.log('🌱 No legacy data found. Bootstrapping initial system state...');
      await this.bootstrapSystem();
    } else {
      console.log('🎉 Migration completed successfully.');
    }
  }

  private static async ensureBackups(): Promise<void> {
    try {
      await fs.mkdir(BACKUP_DIR, { recursive: true });
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      
      const files = await fs.readdir(STORAGE_DIR);
      for (const file of files) {
        const filePath = path.join(STORAGE_DIR, file);
        const stats = await fs.stat(filePath);
        if (stats.isFile() && file.endsWith('.json')) {
          await fs.copyFile(filePath, path.join(BACKUP_DIR, `${file}.${timestamp}.bak`));
        }
      }
    } catch (err) {
      console.warn('⚠️ Could not perform pre-migration backup:', err);
    }
  }

  private static async migrateFromJson(): Promise<boolean> {
    const files = {
        workspaces: path.join(STORAGE_DIR, 'workspaces.json'),
        users: path.join(STORAGE_DIR, 'users.json'),
        clusters: path.join(STORAGE_DIR, 'clusters.json'),
        repos: path.join(STORAGE_DIR, 'repositories.json')
    };

    try {
      await fs.access(files.workspaces);
      console.log('📁 Legacy data detected. Starting migration...');

      // 1. Migrate Workspaces
      const workspacesStr = await fs.readFile(files.workspaces, 'utf-8');
      const workspaces: any[] = JSON.parse(workspacesStr);
      for (const w of workspaces) {
        await this.prisma.workspace.upsert({
          where: { id: w.id },
          update: {},
          create: {
            id: w.id,
            name: w.name,
            ownerId: w.ownerId || 'system',
            createdAt: w.createdAt ? new Date(w.createdAt) : new Date(),
          }
        });
      }

      // 2. Migrate Users
      const usersStr = await fs.readFile(files.users, 'utf-8');
      const users: any[] = JSON.parse(usersStr);
      for (const u of users) {
        await this.prisma.user.upsert({
          where: { username: u.username },
          update: {},
          create: {
            id: u.id,
            username: u.username,
            passwordHash: u.passwordHash,
            displayName: u.displayName || u.username,
            role: u.role || 'Member',
            workspaceId: u.workspaceId,
            createdAt: u.createdAt ? new Date(u.createdAt) : new Date(),
          }
        });
      }

      // 3. Migrate Clusters
      try {
        const clustersStr = await fs.readFile(files.clusters, 'utf-8');
        const clusters: any[] = JSON.parse(clustersStr);
        for (const c of clusters) {
          await this.prisma.cluster.upsert({
            where: { id: c.id },
            update: {},
            create: {
              id: c.id,
              workspaceId: c.workspaceId,
              name: c.name,
              context: c.context,
              health: c.health || 'unknown',
              status: c.status || 'unknown',
              version: c.version,
              nodeCount: c.nodeCount || 0,
              namespaceCount: c.namespaceCount || 0,
            }
          });
        }
      } catch (e) {
        console.warn('⚠️ No clusters.json found during migration.');
      }

      // 4. Migrate Repositories
      try {
        const reposStr = await fs.readFile(files.repos, 'utf-8');
        const repos: any[] = JSON.parse(reposStr);
        for (const r of repos) {
          await this.prisma.repository.create({
            data: {
              id: r.id,
              workspaceId: r.workspaceId || 'default-workspace',
              name: r.name,
              url: r.url,
              provider: r.provider,
              branch: r.branch,
              manifestPath: r.manifestPath,
              encryptedToken: r.token, // Note: tokens might need re-encryption if algorithms differ
              createdAt: r.createdAt ? new Date(r.createdAt) : new Date(),
            }
          });
        }
      } catch (e) {
        console.warn('⚠️ No repositories.json found during migration.');
      }

      return true;
    } catch (err) {
      return false;
    }
  }

  private static async bootstrapSystem(): Promise<void> {
    const workspaceId = uuidv4();
    const adminId = uuidv4();
    
    // Create Default Workspace
    await this.prisma.workspace.create({
      data: {
        id: workspaceId,
        name: 'Default Workspace',
        ownerId: adminId
      }
    });

    // Create Initial Admin
    const passwordHash = await bcrypt.hash('admin123', 10);
    await this.prisma.user.create({
      data: {
        id: adminId,
        username: 'admin',
        passwordHash,
        displayName: 'System Admin',
        role: 'Admin',
        workspaceId,
        forcePasswordChange: true
      }
    });

    console.log('✅ Initial Admin created: username="admin", password="admin123" (Change required on first login)');
  }
}
