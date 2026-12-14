/**
 * Selective Manifest for @web-design-studio/advanced-creative-library (30 Pareto Mechanisms)
 * Importing this file does NOT eagerly execute or compile any mechanism shader/runtime.
 * License: MIT
 */
export const FAMILIES = [
  'Rendu graphique',
  'Simulations physiques',
  'Espaces tridimensionnels',
  'Typographie expérimentale',
  'Narration cinématographique',
  'Composition et interaction'
];

export const MECHANISM_CATALOG = [
  // A. Rendu graphique (WebGL2/GLSL)
  { id: 'glsl-fluid-displacement', name: 'Fluide & Distorsion GLSL', family: 'Rendu graphique', engine: 'webgl2', channel: 'canvas-bg', webglContexts: 1, weight: 'high', license: 'MIT', pointer: true },
  { id: 'glsl-refraction-glass', name: 'Verre Cannelé & Réfraction', family: 'Rendu graphique', engine: 'webgl2', channel: 'canvas-bg', webglContexts: 1, weight: 'high', license: 'MIT', pointer: true },
  { id: 'glsl-procedural-atmosphere', name: 'Atmosphère Procédurale HDR', family: 'Rendu graphique', engine: 'webgl2', channel: 'canvas-bg', webglContexts: 1, weight: 'medium', license: 'MIT', pointer: false },
  { id: 'glsl-dither-print', name: 'Trame Bayer & Gravure GLSL', family: 'Rendu graphique', engine: 'webgl2', channel: 'canvas-bg', webglContexts: 1, weight: 'medium', license: 'MIT', pointer: true },
  { id: 'glsl-image-transition', name: 'Transition Image GLSL', family: 'Rendu graphique', engine: 'webgl2', channel: 'canvas-bg', webglContexts: 1, weight: 'medium', license: 'MIT', pointer: true },

  // B. Simulations physiques
  { id: 'physics-verlet-cloth', name: 'Tissu & Drapé Verlet', family: 'Simulations physiques', engine: 'canvas2d', channel: 'canvas-bg', webglContexts: 0, weight: 'medium', license: 'MIT', pointer: true },
  { id: 'physics-magnetic-field', name: 'Champ Magnétique à Ressorts', family: 'Simulations physiques', engine: 'dom-spring', channel: 'transform', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },
  { id: 'physics-particle-constellation', name: 'Particules & Constellation Spatiale', family: 'Simulations physiques', engine: 'canvas2d', channel: 'canvas-bg', webglContexts: 0, weight: 'medium', license: 'MIT', pointer: true },
  { id: 'physics-matter-bodies', name: 'Corps Rigides & Jetons Physiques', family: 'Simulations physiques', engine: 'canvas2d', channel: 'canvas-bg', webglContexts: 0, weight: 'medium', license: 'MIT', pointer: true },
  { id: 'physics-spring-gesture-sheet', name: 'Volet Gestuel & Comparateur Ressort', family: 'Simulations physiques', engine: 'dom-spring', channel: 'clip-split', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },

  // C. Espaces tridimensionnels
  { id: 'spatial-camera-corridor', name: 'Corridor Caméra 3D Spatial', family: 'Espaces tridimensionnels', engine: 'css-3d', channel: 'children-3d', webglContexts: 0, weight: 'medium', license: 'MIT', pointer: true },
  { id: 'spatial-webgl-sculpture', name: 'Sculpture 3D SDF Raymarchée', family: 'Espaces tridimensionnels', engine: 'webgl2', channel: 'canvas-bg', webglContexts: 1, weight: 'high', license: 'MIT', pointer: true },
  { id: 'spatial-cylindrical-carousel', name: 'Carrousel Cylindrique 3D', family: 'Espaces tridimensionnels', engine: 'css-3d', channel: 'children-3d', webglContexts: 0, weight: 'medium', license: 'MIT', pointer: true },
  { id: 'spatial-infinite-canvas', name: 'Table Infinie Pan & Zoom', family: 'Espaces tridimensionnels', engine: 'dom-transform', channel: 'pan-zoom', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },
  { id: 'spatial-layered-card-3d', name: 'Carte 3D Spéculaire Multicouche', family: 'Espaces tridimensionnels', engine: 'css-3d', channel: 'transform', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },

  // D. Typographie expérimentale
  { id: 'typo-variable-proximity', name: 'Typographie Variable de Proximité', family: 'Typographie expérimentale', engine: 'dom-typography', channel: 'text-split', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },
  { id: 'typo-kinetic-choreography', name: 'Chorégraphie Typographique Masquée', family: 'Typographie expérimentale', engine: 'dom-waapi', channel: 'text-split', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },
  { id: 'typo-morph-scramble', name: 'Morphing & Décodage Typographique', family: 'Typographie expérimentale', engine: 'dom-typography', channel: 'text-content', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },
  { id: 'typo-svg-path-marquee', name: 'Typographie sur Trajectoire SVG', family: 'Typographie expérimentale', engine: 'svg', channel: 'svg-overlay', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },
  { id: 'typo-knockout-media-mask', name: 'Portail Typographique Découpé', family: 'Typographie expérimentale', engine: 'svg-mask', channel: 'mask-overlay', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },

  // E. Narration cinématographique
  { id: 'cinema-pinned-chapters', name: 'Chapitres Épinglés Scrollytelling', family: 'Narration cinématographique', engine: 'dom-scroll', channel: 'chapters', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },
  { id: 'cinema-frame-sequence', name: 'Séquence d’Images Pilotée au Scroll', family: 'Narration cinématographique', engine: 'canvas2d', channel: 'canvas-bg', webglContexts: 0, weight: 'medium', license: 'MIT', pointer: false },
  { id: 'cinema-shaped-portal-wipe', name: 'Ouverture Portail par Masque', family: 'Narration cinématographique', engine: 'css-clip', channel: 'clip-path', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },
  { id: 'cinema-horizontal-filmstrip', name: 'Pellicule Horizontale d’Exposition', family: 'Narration cinématographique', engine: 'dom-transform', channel: 'horizontal-rail', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },
  { id: 'cinema-depth-stack-cards', name: 'Empilement Spatial en Profondeur', family: 'Narration cinématographique', engine: 'dom-transform', channel: 'stack-cards', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },

  // F. Composition et interaction
  { id: 'layout-flip-morph-grid', name: 'Grille Morphing FLIP', family: 'Composition et interaction', engine: 'dom-flip', channel: 'layout', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false },
  { id: 'interaction-fluid-indicator', name: 'Indicateur Fluide Glissant', family: 'Composition et interaction', engine: 'dom-transform', channel: 'nav-indicator', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },
  { id: 'interaction-contextual-cursor', name: 'Curseur Contextuel & Aperçu Index', family: 'Composition et interaction', engine: 'dom-spring', channel: 'cursor-preview', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },
  { id: 'interaction-spotlight-border', name: 'Bordure & Halo Proximité CSS', family: 'Composition et interaction', engine: 'css-vars', channel: 'bg-radial', webglContexts: 0, weight: 'low', license: 'MIT', pointer: true },
  { id: 'transition-seamless-scene', name: 'Transition Continue de Scène', family: 'Composition et interaction', engine: 'view-transitions', channel: 'scene-curtain', webglContexts: 0, weight: 'low', license: 'MIT', pointer: false }
];

export const MECHANISM_BY_ID = Object.fromEntries(MECHANISM_CATALOG.map((m) => [m.id, m]));
