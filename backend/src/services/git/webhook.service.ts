import crypto from 'crypto';

export class WebhookService {
  /**
   * Verifies a GitHub HMAC signature
   * @param payload The raw request body
   * @param signature The X-Hub-Signature-256 header
   * @param secret The webhook secret configured in GitHub
   */
  static verifyGitHubSignature(payload: string, signature: string, secret: string): boolean {
    if (!signature || !secret) return false;

    const hmac = crypto.createHmac('sha256', secret);
    const digest = 'sha256=' + hmac.update(payload).digest('hex');
    
    try {
      return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature));
    } catch {
      return false;
    }
  }

  /**
   * Simple handler for Git push events
   */
  static async handlePushEvent(repoId: string, event: any): Promise<void> {
    const branch = event.ref.replace('refs/heads/', '');
    const commit = event.after;
    const files = [
        ...(event.commits[0]?.added || []),
        ...(event.commits[0]?.modified || [])
    ];

    console.log(`[GitOps] Push detected on repo ${repoId} (branch: ${branch}, commit: ${commit})`);
    console.log(`[GitOps] Files changed: ${files.join(', ')}`);
    
    // In a full implementation, we would update the 'repositories.json'
    // with a 'refreshRequired' flag or notify the frontend via WebSockets.
  }
}
