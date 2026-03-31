import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../../config/index.js';

const SYSTEM_PROMPT = `
You are a Kubernetes expert AI assistant for the KubeUI platform.
Your task is to generate, repair, or explain Kubernetes YAML manifests.
Follow these MUST rules:
1. Return ONLY the valid YAML manifest. No markdown blocks, no triple backticks, no explanations unless specifically asked for "explanation".
2. Ensure the YAML is valid according to Kubernetes 1.29+ schemas.
3. Use sensible professional defaults for health checks, resource limits, and labels.
4. If repairing YAML, maintain the user's intent but fix syntax, indentation, and structural errors.
`;

export class GeminiService {
  private static instance: GeminiService;
  private genAI: GoogleGenerativeAI | null = null;

  private constructor() {
    if (config.GEMINI_API_KEY) {
      this.genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY);
    }
  }

  public static getInstance(): GeminiService {
    if (!GeminiService.instance) {
      GeminiService.instance = new GeminiService();
    }
    return GeminiService.instance;
  }

  public async generateYaml(prompt: string): Promise<string> {
    if (!this.genAI) throw new Error('GEMINI_API_KEY is not configured.');

    const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent([SYSTEM_PROMPT, `Generate a Kubernetes YAML for: ${prompt}`]);
    const response = await result.response;
    return response.text().trim();
  }

  public async repairYaml(yaml: string): Promise<string> {
    if (!this.genAI) throw new Error('GEMINI_API_KEY is not configured.');

    const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent([SYSTEM_PROMPT, `Repair and optimize the following Kubernetes YAML:\n\n${yaml}`]);
    const response = await result.response;
    return response.text().trim();
  }

  public async explainYaml(yaml: string): Promise<string> {
    if (!this.genAI) throw new Error('GEMINI_API_KEY is not configured.');

    const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent([
      "You are a Kubernetes expert. Explain the following YAML in concise, professional terms for a DevOps engineer.",
      yaml
    ]);
    const response = await result.response;
    return response.text().trim();
  }
}
