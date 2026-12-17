import type { Locale } from '../lib/i18n';

// Every UI string that differs per locale lives here. The Spanish object defines
// the key set; the English object is typed against it, so a missing or extra key
// fails the type check. Content (section titles, nav labels, project copy) still
// comes from `content/<collection>/<locale>/`.
const es = {
  navPrimary: 'Navegación principal',
  commandPalette: 'Paleta de comandos',
  commandPaletteShortcut: 'Paleta de comandos (Ctrl+K)',
  commands: 'Comandos',
  theme: 'Tema',
  themePalettes: 'Paletas de tema',
  backToTop: 'Volver arriba',
  languageSwitch: 'Cambiar a inglés',
  contact: 'Contacto',
  viewCv: 'Ver CV',
  copied: 'copiado',
  copyEmail: 'Copiar correo',
  viewSite: 'Ver sitio',
  close: 'Cerrar',
  closeCvPreview: 'Cerrar vista del CV',
  cvTitle: 'Curriculum Vitae',
  present: 'Actualidad',
  previousProjects: 'Proyectos anteriores',
  nextProjects: 'Proyectos siguientes',
  previousPlugins: 'Plugins anteriores',
  nextPlugins: 'Plugins siguientes',
  viewDetailsFor: 'Ver detalle de',
  categoryApps: 'Apps',
  categoryWebs: 'Webs',
  categoryMcps: 'MCP',
  categoryHerdrMods: 'Herdr mods',
  pluginsLead:
    'Widgets de barra para Omarchy, publicados como plugins: cada uno resuelve una parte concreta de la jornada y se configura desde el propio panel.',
  cmdkNavigate: 'navegar',
  cmdkOpen: 'abrir',
  cmdkClose: 'cerrar',
};

export type UiDictionary = { [K in keyof typeof es]: string };

const en: UiDictionary = {
  navPrimary: 'Primary',
  commandPalette: 'Command palette',
  commandPaletteShortcut: 'Command palette (Ctrl+K)',
  commands: 'Commands',
  theme: 'Theme',
  themePalettes: 'Theme palettes',
  backToTop: 'Back to top',
  languageSwitch: 'Switch to Spanish',
  contact: 'Contact',
  viewCv: 'View CV',
  copied: 'copied',
  copyEmail: 'Copy email',
  viewSite: 'View site',
  close: 'Close',
  closeCvPreview: 'Close CV preview',
  cvTitle: 'Resume',
  present: 'Present',
  previousProjects: 'Previous projects',
  nextProjects: 'Next projects',
  previousPlugins: 'Previous plugins',
  nextPlugins: 'Next plugins',
  viewDetailsFor: 'View details for',
  categoryApps: 'Apps',
  categoryWebs: 'Webs',
  categoryMcps: 'MCP',
  categoryHerdrMods: 'Herdr mods',
  pluginsLead:
    'Omarchy bar widgets published as plugins: each one solves a concrete part of the workday and is configured from its own panel.',
  cmdkNavigate: 'navigate',
  cmdkOpen: 'open',
  cmdkClose: 'close',
};

export const UI = { es, en } satisfies Record<Locale, UiDictionary>;

export function getUi(locale: Locale): UiDictionary {
  return UI[locale];
}
