/**
 * @web-design-studio/advanced-creative-library · Selective Lazy Entrypoint
 * Loads only the specific mechanism modules requested by a page or recipe.
 * License: MIT
 */
import { MECHANISM_CATALOG, MECHANISM_BY_ID, FAMILIES } from './catalog.js';
export { MECHANISM_CATALOG, MECHANISM_BY_ID, FAMILIES };
export { getActiveWebGLContexts, getWebGLBudget, setWebGLContextLimit } from './engines/gl-core.js';
export { EASINGS, FrameBudgetMonitor, observeScrollProgress } from './engines/scroll-core.js';

const moduleCache = new Map();

export async function loadMechanism(id) {
  if (!Object.hasOwn(MECHANISM_BY_ID, id)) {
    throw new Error(`Mécanisme inconnu dans la bibliothèque avancée : "${id}"`);
  }
  if (!moduleCache.has(id)) {
    moduleCache.set(id, import(`./mechanisms/${id}/index.js`));
  }
  return moduleCache.get(id);
}

export async function mountMechanism(id, element, options = {}, env = {}) {
  const mod = await loadMechanism(id);
  const instance = mod.mount(element, options, env);
  return { meta: mod.meta, ...instance };
}

export async function loadAllMeta() {
  const entries = await Promise.all(MECHANISM_CATALOG.map(async (item) => (await loadMechanism(item.id)).meta));
  return entries;
}
