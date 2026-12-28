// NVIDIA NIM / build.nvidia.com — OpenAI-compatible endpoint.
import { createOpenAICompatible } from './openaiCompatible.js';

export default createOpenAICompatible({
  id: 'nvidia',
  label: 'NVIDIA',
  requiresKey: true,
  defaultBaseUrl: 'https://integrate.api.nvidia.com/v1',
  keyUrl: 'https://build.nvidia.com/settings/api-keys',
  docsUrl: 'https://docs.api.nvidia.com/nim/reference/llm-apis',
  capabilities: ['chat'],
});
