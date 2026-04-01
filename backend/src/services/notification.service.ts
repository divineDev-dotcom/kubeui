import nodemailer from 'nodemailer';
import axios from 'axios';
import { config } from './config.service.js';
import { PrismaService } from './prisma.service.js';

export interface NotificationPayload {
  type: 'deploy' | 'health' | 'git' | 'ai' | 'system';
  title: string;
  message: string;
  workspaceId: string;
  metadata?: any;
}

export class NotificationService {
  private static prisma = PrismaService.getInstance();

  /**
   * Dispatches a notification via configured channels.
   */
  public static async dispatch(payload: NotificationPayload): Promise<void> {
    // 1. Log in DB
    await this.prisma.notification.create({
      data: {
        workspaceId: payload.workspaceId,
        type: payload.type,
        content: JSON.stringify({ 
          title: payload.title, 
          message: payload.message, 
          metadata: payload.metadata 
        }),
      }
    });

    // 2. Outbound Channels (In production, these would be filtered by user preferences)
    await Promise.allSettled([
      this.sendEmail(payload),
      this.triggerWebhooks(payload),
    ]);
  }

  /**
   * Sends an email via SMTP.
   */
  private static async sendEmail(payload: NotificationPayload): Promise<void> {
    const smtpHost = config.get('SMTP_HOST');
    if (!smtpHost) return;

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: config.get('SMTP_PORT') || 587,
        secure: config.get('SMTP_SECURE') === 'true',
        auth: {
          user: config.get('SMTP_USER'),
          pass: config.get('SMTP_PASS'),
        },
      });

      await transporter.sendMail({
        from: config.get('SMTP_FROM') || '"KubeUI" <notifications@kubeui.io>',
        to: config.get('ADMIN_NOTIFICATION_EMAIL'),
        subject: `[${payload.type.toUpperCase()}] ${payload.title}`,
        text: payload.message,
        html: `<p>${payload.message}</p>`,
      });
    } catch (err) {
      console.error('❌ Failed to send notification email:', err);
    }
  }

  /**
   * Triggers outbound webhooks.
   */
  private static async triggerWebhooks(payload: NotificationPayload): Promise<void> {
    // Collect workspace-specific webhooks (mocking the query for now)
    const webhookUrls: string[] = []; // In Phase 8, these would be in the 'Setting' or 'Webhook' table.
    
    for (const url of webhookUrls) {
      try {
        await axios.post(url, payload, { timeout: 5000 });
      } catch (err) {
        console.error(`❌ Webhook failed: ${url}`);
      }
    }
  }

  /**
   * Test SMTP connection.
   */
  public static async testSmtp(options: any): Promise<boolean> {
    try {
      const transporter = nodemailer.createTransport(options);
      await transporter.verify();
      return true;
    } catch (err) {
      return false;
    }
  }
}
