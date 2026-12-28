// Custom OpenAI-compatible API: the user supplies the base URL (e.g. http://host:port/v1).
// An API key is optional because many self-hosted gateways do not use one.
import { createOpenAICompatible } from './openaiCompatible.js';
import { HttpError } from './util.js';

const adapter = createOpenAICompatible({
  id: 'custom',
  label: 'Custom API',
  requiresKey: false,
  keyOptional: true,
  modelsWithoutKey: true,
  defaultBaseUrl: '',
  keyUrl: '',
  docsUrl: '',
  capabilities: ['chat'],
});

const listModelsBase = adapter.listModels;
adapter.listModels = async (cfg) => {
  if (!cfg.baseUrl) throw new HttpError(400, 'Set the Custom API base URL first (for example http://localhost:8080/v1).');
  return listModelsBase(cfg);
};

export default adapter;
