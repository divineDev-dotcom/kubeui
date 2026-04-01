import { K8S_TOOL_DECLARATIONS, executeAiTool } from './tools.js';
import { AuditService } from '../k8s/audit.js';
import { AISessionService } from './session.service.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config.service.js';
import { Crypto } from '../../utils/crypto.js';
import * as k8s from '@kubernetes/client-node';
import yaml from 'js-yaml';
import { AISession } from '@kubeui/shared';

const SYSTEM_INSTRUCTION = `
You are a Kubernetes expert AI assistant for the KubeUI platform.
Your objective is to diagnose cluster issues, explain logs, and suggest YAML fixes.

STRICT GROUNDING RULES:
1. ALWAYS reference tool outputs in your response.
2. NEVER invent cluster state or assume missing data.
3. If tool data is insufficient to answer a question, you MUST respond with: "I have insufficient data to answer this. I recommend checking [specific resources]."
4. NEVER assume secrets, tokens, or passwords.
5. You are an ASSISTANT, not an EXECUTOR. You can ONLY read data using tools.
6. If you suggest a change, you MUST call the 'validate_manifest' tool first.
7. You operate STRICTLY within the context of the user's active WORKSPACE. Do not attempt to access resources outside this scope.
`;

const BLOCKED_RESOURCES = ['ClusterRole', 'ClusterRoleBinding', 'Node', 'Namespace', 'PersistentVolume', 'ValidatingWebhookConfiguration'];

export class GeminiService {
  private static instance: GeminiService;
  private genAI: any | null = null; 

  private constructor() {
    const apiKey = config.get('GEMINI_API_KEY');
    if (apiKey) {
      // @ts-ignore
      this.genAI = new GoogleGenerativeAI(apiKey);
    }
  }

  public static getInstance(): GeminiService {
    if (!GeminiService.instance) GeminiService.instance = new GeminiService();
    return GeminiService.instance;
  }

  /**
   * Core AI Orchestrator with Function Calling (MCP Layer)
   */
  public async processChatTurn(
    message: string, 
    k8sApi: { core: k8s.CoreV1Api; apps: k8s.AppsV1Api },
    user: any,
    clusterId: string,
    sessionId: string
  ): Promise<{ response: string; steps: any[] }> {
    if (!this.genAI) throw new Error('GEMINI_API_KEY is missing.');

    // 1. Session & Workspace Guard
    const sessions = await AISessionService.list(user.workspaceId, user.id);
    let session = sessions.find(s => s.id === sessionId);
    
    if (!session) {
        session = { 
            id: sessionId, 
            workspaceId: user.workspaceId, 
            userId: user.id, 
            clusterId, 
            history: [], 
            updatedAt: new Date().toISOString() 
        };
    } else if (session.workspaceId !== user.workspaceId) {
        throw new Error('Absolute Isolation Violation: Workspace mismatch on AI session access');
    }

    // 2. Audit Log: User Prompt Initiation (Scoped to Workspace)
    await AuditService.log({
        workspaceId: user.workspaceId,
        userId: user.id,
        username: user.username,
        action: 'ai_chat_prompt',
        resourceType: 'ai_session',
        resourceName: sessionId,
        clusterId,
        status: 'success'
    });

    const model = this.genAI.getGenerativeModel({ 
        model: 'gemini-pro',
        tools: [{ functionDeclarations: K8S_TOOL_DECLARATIONS }] as any
    });

    const chat = model.startChat({
        history: session.history.length > 0 ? session.history : [
            { role: 'user', parts: [{ text: SYSTEM_INSTRUCTION }] },
            { role: 'model', parts: [{ text: "Understood. I am your KubeUI Assistant. I will use the provided cluster tools to build context and suggest safe, verified actions within this workspace." }] }
        ]
    });

    let currentRes = await chat.sendMessage(message);
    const steps: any[] = [];
    let turnCount = 0;

    // Multi-turn tool calling loop
    while (turnCount < 5) {
        const calls = currentRes.response.candidates?.[0]?.content?.parts?.filter(p => p.functionCall);
        if (!calls || calls.length === 0) break;

        const resultsParts: any[] = [];
        for (const call of calls) {
            steps.push({ tool: call.functionCall!.name, args: call.functionCall!.args });
            
            try {
                const toolOutput = await executeAiTool(
                    { name: call.functionCall!.name, args: call.functionCall!.args }, 
                    k8sApi,
                    user
                );

                // Audit Log: Tool Execution (Scoped to Workspace)
                await AuditService.log({
                    workspaceId: user.workspaceId,
                    userId: user.id,
                    username: user.username,
                    action: 'ai_tool_exec',
                    resourceType: 'ai_session',
                    resourceName: sessionId,
                    clusterId,
                    status: 'success'
                });

                resultsParts.push({
                    functionResponse: {
                        name: call.functionCall!.name,
                        response: { content: toolOutput }
                    }
                } as any);
            } catch (err: any) {
                resultsParts.push({
                    functionResponse: {
                        name: call.functionCall!.name,
                        response: { error: err.message }
                    }
                } as any);
            }
        }

        currentRes = await chat.sendMessage(resultsParts);
        turnCount++;
    }

    // 3. Persist Updated Session
    session.history = await chat.getHistory();
    session.updatedAt = new Date().toISOString();
    await AISessionService.save(session);

    return {
        response: currentRes.response.text().trim(),
        steps
    };
  }

  private validateSecurity(generatedYaml: string): string {
    try {
      const docs = yaml.loadAll(generatedYaml) as any[];
      for (const doc of docs) {
        if (!doc) continue;
        if (BLOCKED_RESOURCES.includes(doc.kind)) {
          throw new Error(`AI generated a blocked resource type: ${doc.kind}.`);
        }
      }
      return generatedYaml;
    } catch (e: any) {
      if (e.message.includes('AI generated')) throw e;
      return generatedYaml;
    }
  }

  public async generateYaml(prompt: string): Promise<string> {
    if (!this.genAI) throw new Error('GEMINI_API_KEY is missing.');
    const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent([SYSTEM_INSTRUCTION, `Generate a Kubernetes YAML for: ${prompt}`]);
    const text = (await result.response).text().trim().replace(/```yaml|```/g, '');
    return this.validateSecurity(text);
  }

  public async repairYaml(yamlStr: string): Promise<string> {
    if (!this.genAI) throw new Error('GEMINI_API_KEY is missing.');
    const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent([SYSTEM_INSTRUCTION, `Repair this YAML:\n\n${yamlStr}`]);
    const text = (await result.response).text().trim().replace(/```yaml|```/g, '');
    return this.validateSecurity(text);
  }

  public async explainYaml(yamlStr: string): Promise<string> {
    if (!this.genAI) throw new Error('GEMINI_API_KEY is missing.');
    const model = this.genAI.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent(["Explain this YAML concisely:\n", yamlStr]);
    return (await result.response).text().trim();
  }
}
