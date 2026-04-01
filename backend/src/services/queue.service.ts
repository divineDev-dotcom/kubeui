import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { config } from './config.service.js';

/**
 * Production-ready Job Queue Service using BullMQ and Redis.
 */
export class QueueService {
  private static instance: QueueService;
  private redisConnection: IORedis;
  private queues: Map<string, Queue> = new Map();

  private constructor() {
    this.redisConnection = new IORedis(config.get('REDIS_URL'), {
      maxRetriesPerRequest: null, // Required by BullMQ
    });
  }

  public static getInstance(): QueueService {
    if (!QueueService.instance) {
      QueueService.instance = new QueueService();
    }
    return QueueService.instance;
  }

  /**
   * Gets or initializes a queue by name.
   */
  public getQueue(name: string): Queue {
    if (!this.queues.has(name)) {
      const queue = new Queue(name, { 
        connection: this.redisConnection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 1000,
          },
          removeOnComplete: true,
          removeOnFail: 1000, // Keep failed jobs for investigation
        }
      });
      this.queues.set(name, queue);
    }
    return this.queues.get(name)!;
  }

  /**
   * Adds a job to a specific queue.
   */
  public async addJob(queueName: string, jobName: string, data: any): Promise<void> {
    const queue = this.getQueue(queueName);
    await queue.add(jobName, data);
  }

  public async shutdown(): Promise<void> {
    for (const queue of this.queues.values()) {
      await queue.close();
    }
    await this.redisConnection.quit();
  }
}

export const queueService = QueueService.getInstance();
