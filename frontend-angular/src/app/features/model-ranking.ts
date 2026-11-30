/** Proyección de OpenRouter. Hay campos opcionales porque el catálogo reúne modalidades y proveedores distintos. */
export interface CatalogModel {
  id: string;
  name: string;
  context_length?: number | null;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { input_modalities?: string[]; output_modalities?: string[] };
  supported_parameters?: string[];
  expiration_date?: string | null;
  endpoints?: string[];
  benchmarks?: { artificial_analysis?: { intelligence_index?: number | null } };
}

// Cada prioridad reparte 100 puntos posibles. Los pesos también sirven de máximos en el panel de detalle.
export const priorities = {
  balanced: { label: 'Equilibrada', power: 70, cost: 15, capabilities: 15 },
  power: { label: 'Máxima potencia', power: 85, cost: 5, capabilities: 10 },
  cost: { label: 'Ahorro', power: 60, cost: 25, capabilities: 15 },
  capabilities: { label: 'Versatilidad', power: 65, cost: 10, capabilities: 25 }
};

export type ModelPriority = keyof typeof priorities;
export type Capability = 'image' | 'audio' | 'video' | 'file' | 'tools' | 'structured' | 'reasoning' | 'context';

// Cada capacidad cuenta igual dentro de este criterio. El catálogo puede indicar entradas, salidas o parámetros.
export const capabilityLabels: Record<Capability, string> = {
  image: 'Imágenes',
  audio: 'Audio',
  video: 'Vídeo',
  file: 'Archivos',
  tools: 'Herramientas',
  structured: 'Salida estructurada',
  reasoning: 'Razonamiento configurable',
  context: 'Contexto ≥ 128.000 tokens'
};

const capabilities = Object.keys(capabilityLabels) as Capability[];

// Google limita el acceso a estos modelos 2.5 a quienes ya los usaban.
// https://ai.google.dev/gemini-api/docs/deprecations
const restrictedModels = /^google\/gemini-2\.5-(?:flash-lite|flash|pro)(?::|$)/;
const routers = new Set(['openrouter/auto', 'openrouter/free']);

// Un índice ausente se conserva como null para distinguir falta de medición de un índice cuyo valor es cero.
function intelligenceIndex(model: CatalogModel): number | null {
  const value = model.benchmarks?.artificial_analysis?.intelligence_index;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}

// OpenRouter expresa los precios como cadenas en dólares por token. Se normalizan a USD por millón.
function pricePerMillion(value?: string): number | null {
  if (!value?.trim()) return null;
  const price = Number(value) * 1_000_000;
  return Number.isFinite(price) && price >= 0 ? price : null;
}

/** Puntúa el catálogo activo con una referencia común y conserva hasta diez familias tras filtrar. */
export function rankModels(
  models: CatalogModel[], priority: ModelPriority, required: Capability | '', maxPrice: number,
  now = Date.now()
) {
  const weights = priorities[priority];
  // Los resultados deben apuntar a un modelo con uso publicado. Se excluyen alias, retirados y acceso restringido.
  const active = models.filter(model =>
    /^[a-z\d_.-]+\/[a-z\d_.:-]+$/i.test(model.id) && model.endpoints?.length &&
    !routers.has(model.id) && !restrictedModels.test(model.id) &&
    !(model.expiration_date && Date.parse(model.expiration_date) <= now)
  );
  const synchronousModels = new Set(active.filter(model => !model.id.endsWith(':batch')).map(model => model.id.split(':')[0]));
  // Se normaliza contra el mejor índice del catálogo completo. Cambiar un filtro no altera la referencia de potencia.
  const maxPower = Math.max(1, ...active.map(model => intelligenceIndex(model) ?? 0));
  const candidates = active.map(model => {
    const benchmark = intelligenceIndex(model);
    const context = model.context_length ?? 0;
    const outputs = model.architecture?.output_modalities ?? [];
    const inputs = model.architecture?.input_modalities ?? [];
    const parameters = model.supported_parameters ?? [];
    // Solo se comparan tarifas de entrada y salida de texto. Un precio vacío no significa que el modelo sea gratis.
    const canPriceText = outputs.includes('text') && inputs.includes('text');
    const inputPrice = canPriceText ? pricePerMillion(model.pricing?.prompt) : null;
    const outputPrice = canPriceText ? pricePerMillion(model.pricing?.completion) : null;
    const averagePrice = inputPrice !== null && outputPrice !== null ? (inputPrice + outputPrice) / 2 : null;

    const supported = {
      image: inputs.includes('image') || outputs.includes('image'),
      audio: inputs.includes('audio') || ['audio', 'speech', 'transcription'].some(type => outputs.includes(type)),
      video: inputs.includes('video') || outputs.includes('video'),
      file: inputs.includes('file') || inputs.includes('pdf'),
      tools: parameters.includes('tools'),
      structured: parameters.includes('structured_outputs'),
      reasoning: parameters.includes('reasoning'),
      context: context >= 128_000
    };
    const available = capabilities.filter(capability => supported[capability]);
    // El coste aporta todo el peso si es cero y la mitad a 2 USD por millón. Su aporte disminuye al subir el precio.
    const costScore = averagePrice === null ? 0 : 1 / (1 + averagePrice / 2);
    // Estos son los puntos sin redondear que dibuja cada segmento. La nota visible se redondea una vez calculada la suma.
    const contribution = {
      power: weights.power * ((benchmark ?? 0) / maxPower),
      cost: weights.cost * costScore,
      capabilities: weights.capabilities * (available.length / capabilities.length)
    };
    const points = contribution.power + contribution.cost + contribution.capabilities;

    return {
      id: model.id, name: model.name, inputPrice, outputPrice, averagePrice, context, benchmark, supported,
      capabilities: available.map(capability => capabilityLabels[capability]),
      contribution, points, score: Math.max(1, Math.round(points))
    };
  });

  // Los filtros acotan los modelos ya puntuados. Se prefiere el uso inmediato frente a la variante por lotes.
  const matching = candidates.filter(candidate =>
    (!candidate.id.endsWith(':batch') || !synchronousModels.has(candidate.id.split(':')[0])) &&
    (!required || candidate.supported[required]) &&
    (!Number.isFinite(maxPrice) || (candidate.averagePrice !== null && candidate.averagePrice <= maxPrice))
  ).sort((first, second) =>
    second.points - first.points || (second.benchmark ?? -1) - (first.benchmark ?? -1) || first.id.localeCompare(second.id)
  );

  // Se conserva la variante mejor situada de cada familia. La puntuación completa resuelve diferencias de redondeo.
  const ranked = new Map<string, typeof matching[number]>();
  for (const candidate of matching) {
    const family = candidate.id.split(':')[0];
    if (!ranked.has(family)) {
      ranked.set(family, candidate);
    }
  }
  return {
    scored: new Set(candidates.map(candidate => candidate.id.split(':')[0])).size,
    benchmarked: new Set(candidates.filter(candidate => candidate.benchmark !== null).map(candidate => candidate.id.split(':')[0])).size,
    matching: ranked.size,
    powerReference: maxPower,
    top: [...ranked.values()].slice(0, 10)
  };
}
