import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ApiResponse } from '@kubeui/shared';
import { z } from 'zod';
import { GeminiService } from '../services/ai/gemini.js';

const generateSchema = z.object({
  prompt: z.string().min(1),
});

const repairSchema = z.object({
  yaml: z.string().min(1),
});

const aiRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const gemini = GeminiService.getInstance();

  // Generate YAML from Prompt
  fastify.post('/api/ai/generate', async (request, reply): Promise<ApiResponse<string>> => {
    const { prompt } = generateSchema.parse(request.body);
    const result = await gemini.generateYaml(prompt);
    
    return {
      success: true,
      data: result,
      metadata: { timestamp: new Date().toISOString() },
    };
  });

  // Repair/Optimize YAML
  fastify.post('/api/ai/repair', async (request, reply): Promise<ApiResponse<string>> => {
    const { yaml } = repairSchema.parse(request.body);
    const result = await gemini.repairYaml(yaml);

    return {
      success: true,
      data: result,
      metadata: { timestamp: new Date().toISOString() },
    };
  });

  // Explain YAML
  fastify.post('/api/ai/explain', async (request, reply): Promise<ApiResponse<string>> => {
    const { yaml } = repairSchema.parse(request.body);
    const result = await gemini.explainYaml(yaml);

    return {
      success: true,
      data: result,
      metadata: { timestamp: new Date().toISOString() },
    };
  });
};

export default aiRoutes;
