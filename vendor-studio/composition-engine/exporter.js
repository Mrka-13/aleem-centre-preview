/**
 * Composition Engine · Tree-Shaken Production Code Exporters (ESM / HTML / React)
 * Generates code importing ONLY the exact mechanisms used in the recipe.
 * License: MIT
 */
import { validateRecipe } from './schema.js';

export function exportESModule(rawRecipe, { libPath = './advanced-creative-library', enginePath = './composition-engine/index.js', mode = 'composer' } = {}) {
  const recipe = validateRecipe(rawRecipe);
  const unique = [...new Set(recipe.steps.map((s) => s.mechanism))];
  if (mode === 'direct') {
    const imports = unique.map((id, i) => `import { mount as mount${i} } from '${libPath}/mechanisms/${id}/index.js';`).join('\n');
    const mapIdx = Object.fromEntries(unique.map((id, i) => [id, i]));
    const calls = recipe.steps.map((s) => {
      const opts = JSON.stringify({ ...(s.variant ? { variant: s.variant } : {}), ...(s.options || {}) });
      return `  mount${mapIdx[s.mechanism]}(root.querySelector(${JSON.stringify(s.target)}), ${opts}),`;
    }).join('\n');
    return `// Export tree-shaken direct (${unique.length} module(s), licence MIT)\n${imports}\n\nexport function mountRecipe(root = document) {\n  const instances = [\n${calls}\n  ];\n  return () => instances.forEach((fx) => fx?.destroy());\n}\n`;
  }
  const clean = {
    version: 2,
    id: recipe.id,
    name: recipe.name,
    context: recipe.context,
    budgets: recipe.budgets,
    steps: recipe.steps.map(({ id, mechanism, variant, target, layer, trigger, at, duration, easing, scrollRange, options }) => ({
      id, mechanism, ...(variant ? { variant } : {}), target, layer, trigger, at, duration, easing, scrollRange, options
    }))
  };
  return `// Export Composition Engine V2.0 (chargement paresseux de ${unique.length} mécanisme(s), MIT)\nimport { compose } from '${enginePath}';\n\nexport const recipe = ${JSON.stringify(clean, null, 2)};\n\nexport async function initComposition(root = document) {\n  return compose(root, recipe);\n}\n// Appeler composition.destroy() avant démontage.\n`;
}

export function exportHTMLSnippet(rawRecipe) {
  const recipe = validateRecipe(rawRecipe);
  const targets = [...new Set(recipe.steps.map((s) => s.target))].map((sel) => {
    const id = sel.startsWith('#') ? ` id="${sel.slice(1)}"` : '';
    const cls = sel.startsWith('.') ? ` class="${sel.slice(1)}"` : '';
    return `    <div${id}${cls} style="min-height:360px;position:relative;overflow:hidden;"></div>`;
  }).join('\n');
  const js = exportESModule(recipe).replace(/^/gm, '    ');
  return `<!doctype html>\n<html lang="fr">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${recipe.name}</title>\n</head>\n<body style="margin:0;background:#0b0c0e;color:#f2efe9;font-family:'IBM Plex Sans',system-ui,sans-serif;">\n  <main>\n${targets}\n  </main>\n  <script type="module">\n${js}\n    const active = await initComposition(document);\n    window.addEventListener('pagehide', () => active.destroy());\n  </script>\n</body>\n</html>\n`;
}

export function exportReactComponent(rawRecipe) {
  const recipe = validateRecipe(rawRecipe);
  const compName = (recipe.id || 'CreativeScene').replace(/(^|[^a-zA-Z0-9]+)([a-zA-Z0-9])/g, (_, __, ch) => ch.toUpperCase());
  const js = exportESModule(recipe);
  return `import { useEffect, useRef } from 'react';\n${js}\nexport function ${compName}() {\n  const ref = useRef(null);\n  useEffect(() => {\n    let instance = null;\n    let cancelled = false;\n    if (ref.current) {\n      compose(ref.current, recipe).then((c) => {\n        if (cancelled) c.destroy();\n        else instance = c;\n      });\n    }\n    return () => { cancelled = true; instance?.destroy(); };\n  }, []);\n  return <section ref={ref} style={{ position: 'relative', minHeight: '70vh' }} />;\n}\n`;
}
