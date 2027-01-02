export interface ScriptDiagnosis {
  jqueryReferences: number;
  jqueryInline: number;
  jqueryAjax: number;
  xmlHttpRequest: number;
}

const JS_TYPES = /^(?:module|(?:text|application)\/(?:java|ecma)script)$/i;
const JQUERY_ASSET = /(?:^|\/)jquery(?:[.-]v?\d+(?:\.\d+){0,2})?(?:\.slim)?(?:\.min)?\.js$/i;
const JQUERY_PACKAGE = /(?:^|\/)jquery(?:@|\/)v?\d+(?:\.\d+){0,2}(?:\/|$)/i;
const JQUERY_CDN = /\/ajax\/libs\/jquery\/\d+(?:\.\d+){0,2}\//i;
const JQUERY_USAGE = /(?:^|[^\w$.])jQuery\s*(?:\(|\.)/;
const JQUERY_AJAX = /(?:^|[^\w$.])(?:jQuery|\$)\s*\.\s*(?:ajax|get|post|getJSON|getScript)\s*\(/;
const XHR = /(?:^|[^\w$.])new\s+(?:(?:window|globalThis)\s*\.\s*)?XMLHttpRequest\s*\(/;

// Hide ordinary quoted strings and comments. This is a signal detector, not a
// JavaScript parser: aliases, bundles and computed properties require review.
const IGNORE = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/g;

function isJqueryReference(reference: string): boolean {
  try {
    const path = decodeURIComponent(new URL(reference, 'https://invalid.invalid/').pathname);
    return JQUERY_ASSET.test(path) || JQUERY_PACKAGE.test(path) || JQUERY_CDN.test(path);
  } catch {
    return false;
  }
}

export function diagnoseScript(element: Element, counts: ScriptDiagnosis): void {
  const type = (element.getAttribute('type') ?? '').split(';')[0].trim();
  if (type && !JS_TYPES.test(type)) return;

  const reference = element.getAttribute('src');
  if (reference !== null) {
    if (isJqueryReference(reference)) counts.jqueryReferences++;
    return; // External script text (including inline fallback) is never inspected.
  }

  const code = (element.textContent ?? '').replace(IGNORE, ' ');
  const hasJqueryAjax = JQUERY_AJAX.test(code);
  if (JQUERY_USAGE.test(code) || hasJqueryAjax) counts.jqueryInline++;
  if (hasJqueryAjax) counts.jqueryAjax++;
  if (XHR.test(code)) counts.xmlHttpRequest++;
}
