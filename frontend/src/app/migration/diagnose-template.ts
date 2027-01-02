import { diagnoseScript, type ScriptDiagnosis } from './diagnose-scripts';

const BLOGGER = 'http://www.google.com/2005/gml/b';
const XHTML = 'http://www.w3.org/1999/xhtml';
const MIGRATION_ATTRIBUTES = ['data-toggle', 'data-target', 'data-dismiss', 'data-parent', 'data-ride', 'data-slide', 'data-slide-to'];

export const MAX_TEMPLATE_BYTES = 2 * 1024 * 1024;

export interface TemplateDiagnosis {
  versions: string[];
  sections: number;
  widgets: number;
  legacy: { name: string; count: number }[];
  customScripts: number;
  scripts: ScriptDiagnosis;
}

function bootstrapVersion(reference: string): string | undefined {
  // A filename alone does not establish the version of a locally hosted bundle.
  try {
    const path = decodeURIComponent(new URL(reference, 'https://invalid.invalid/').pathname);
    return path.match(/(?:^|\/)bootstrap(?:@|\/|-v?)([45](?:\.\d+){0,2})(?=\/|$|[-.](?:min|bundle|css|js)\b)/i)?.[1];
  } catch {
    return undefined;
  }
}

export function diagnoseTemplate(xml: string): TemplateDiagnosis {
  // Blogger exports normally use the simple HTML DOCTYPE. Do not accept DTDs or entities.
  const declarations = xml.match(/<!DOCTYPE\b[^>]*(?:>|$)/gi) ?? [];
  if (declarations.some(declaration => !/^<!DOCTYPE\s+html\s*>$/i.test(declaration))) {
    throw new Error('O diagnóstico aceita apenas o DOCTYPE simples do Blogger, sem DTD externo ou entidades.');
  }
  const parsed = new DOMParser().parseFromString(xml, 'application/xml');
  if (parsed.getElementsByTagNameNS('*', 'parsererror').length) {
    throw new Error('O arquivo não é um XML válido. Exporte novamente o tema pelo Blogger e tente de novo.');
  }
  const sections = parsed.getElementsByTagNameNS(BLOGGER, 'section').length;
  const widgets = parsed.getElementsByTagNameNS(BLOGGER, 'widget').length;
  if (parsed.documentElement?.localName !== 'html' || (!sections && !widgets)) {
    throw new Error('Este XML não parece um tema do Blogger: não encontrei seções nem widgets.');
  }

  const versions = new Set<string>();
  const legacyCounts = new Map<string, number>();
  let customScripts = 0;
  const scripts: ScriptDiagnosis = { jqueryReferences: 0, jqueryInline: 0, jqueryAjax: 0, xmlHttpRequest: 0 };
  for (const element of parsed.getElementsByTagName('*')) {
    if (element.namespaceURI !== XHTML && element.namespaceURI !== null) continue;
    const reference = element.localName === 'script' ? element.getAttribute('src')
      : element.localName === 'link' ? element.getAttribute('href') : null;
    const version = reference ? bootstrapVersion(reference) : undefined;
    if (version) versions.add(version);
    if (element.localName === 'script') {
      if (!version) customScripts++;
      diagnoseScript(element, scripts);
    }
    for (const name of MIGRATION_ATTRIBUTES) {
      if (element.hasAttribute(name)) legacyCounts.set(name, (legacyCounts.get(name) ?? 0) + 1);
    }
  }
  return {
    versions: [...versions].sort(), sections, widgets, customScripts, scripts,
    legacy: MIGRATION_ATTRIBUTES.flatMap(name => legacyCounts.has(name) ? [{ name, count: legacyCounts.get(name)! }] : []),
  };
}
