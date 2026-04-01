import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config.service.js';
import { NotificationService, NotificationPayload } from '../notification.service.js';

/**
 * Production-ready Background Workers for Phase 8.
 */
export class WorkerManager {
  private static redisConnection: IORedis;
  private static workers: Map<string, Worker> = new Map();

  /**
   * Initializes all background workers.
   */
  public static async init(): Promise<void> {
    this.redisConnection = new IORedis(config.get('REDIS_URL'), {
      maxRetriesPerRequest: null,
    });

    console.log('🚀 Initializing Phase 8 Workers...');

    // 1. Notification Worker
    this.createWorker('notifications', async (job: Job<NotificationPayload>) => {
      console.log(`🔔 Processing Notification: ${job.data.title}`);
      await NotificationService.dispatch(job.data);
    });

    // 2. Git Sync Worker
    this.createWorker('git-sync', async (job: Job<{ repositoryId: string; workspaceId: string }>) => {
        console.log(`🔄 Processing Git Sync: ${job.data.repositoryId}`);
        // TODO: In Phase 8, delegate to Actual GitSyncService (Relies on Prisma)
        await new Promise(resolve => setTimeout(resolve, 5000));
        console.log(`✅ Git Sync Completed: ${job.data.repositoryId}`);
    });

    // 3. System Tasks Worker (Cleanup, Health Checks)
    this.createWorker('system-tasks', async (job: Job<{ action: string }>) => {
      console.log(`⚙️ Processing System Task: ${job.data.action}`);
    });
  }

  /**
   * Helper to create and track a worker.
   */
  private static createWorker(name: string, processor: (job: Job) => Promise<void>): void {
    const worker = new Worker(name, processor, { 
      connection: this.redisConnection,
      concurrency: 5, // Process 5 jobs at a time per worker instance
    });

    worker.on('failed', (job, err) => {
      console.error(`❌ Worker [${name}] Job Failed [${job?.id}]:`, err);
    });

    worker.on('completed', (job) => {
        console.log(`✅ Worker [${name}] Job Completed [${job.id}]`);
    });

    this.workers.set(name, worker);
  }

  public static async shutdown(): Promise<void> {
    console.log('💤 Shutting down workers...');
    for (const worker of this.workers.values()) {
      await worker.close();
    }
    await this.redisConnection.quit();
  }
}
