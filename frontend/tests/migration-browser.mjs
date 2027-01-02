import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const dist = new URL('../dist/softload/browser/', import.meta.url);
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const server = createServer(async (request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (path === '/api/frontend/bootstrap') {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ user: null, cores: [], fontes: [], nichos: [], exemplos: [] }));
    return;
  }
  const file = path === '/criar' ? 'index.html' : path.slice(1);
  if (!/^[\w.-]+$/.test(file)) { response.writeHead(404).end(); return; }
  try {
    const bytes = await readFile(new URL(file, dist));
    response.setHeader('Content-Type', mime[file.split('.').at(-1)] || 'application/octet-stream');
    response.end(bytes);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const input = text => ({ name: 'theme.xml', mimeType: 'application/xml', buffer: Buffer.from(text) });
const wrapper = head => '<!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:b="http://www.google.com/2005/gml/b"><head>' +
  head + '</head><body><b:section id="main"><b:widget id="Blog1" type="Blog"/></b:section><button data-toggle="collapse">Menu</button></body></html>';
let browser;
try {
  browser = await chromium.launch({
    ...(process.env.SOFTLOAD_CHROMIUM_EXECUTABLE ? { executablePath: process.env.SOFTLOAD_CHROMIUM_EXECUTABLE } : {}),
    headless: true,
  });
  for (const width of [1366, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const requests = [];
    const errors = [];
    page.on('request', request => requests.push(request.url()));
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://**/*', route => route.abort());
    await page.goto(origin + '/criar');
    await page.getByText('Laboratório de Migração', { exact: true }).click();
    const picker = page.getByLabel('Escolher XML do Blogger');
    await picker.setInputFiles(input(wrapper(
      '<link href="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/css/bootstrap.min.css"/>' +
      '<script src="https://example.invalid/uploaded-script.js"/><script>window.migrationExecuted=true;</script>'
    )));
    await page.getByText('4.6.2', { exact: true }).waitFor();
    await page.getByText('1 seção e 1 widget no XML.').waitFor();
    await page.getByText('data-toggle', { exact: true }).waitFor();
    await page.getByText('2 scripts sem versão', { exact: false }).waitFor();
    assert.equal(await page.evaluate(() => window.migrationExecuted), undefined);
    assert.equal(requests.some(url => /uploaded-script|bootstrap@4/.test(url)), false);
    await picker.setInputFiles(input('<html><broken></html>'));
    await page.getByRole('alert').filter({ hasText: 'não é um XML válido' }).waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Resultado do diagnóstico' }).count(), 0);
    await picker.setInputFiles(input('<!DOCTYPE html SYSTEM "https://example.invalid/external.dtd"><html/>'));
    await page.getByRole('alert').filter({ hasText: 'sem DTD externo' }).waitFor();
    assert.equal(requests.some(url => url.includes('external.dtd')), false);
    await picker.setInputFiles({ name: 'big.xml', mimeType: 'application/xml', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
    await page.getByRole('alert').filter({ hasText: 'de até 2 MB' }).waitFor();
    await picker.setInputFiles(input(wrapper('<link href="/css/bootstrap.min.css"/>')));
    await page.getByText('Não encontrei uma referência explícita', { exact: false }).waitFor();
    const fixtures = [
      ['menu-modal-v4.xml', '1 seção e 1 widget no XML.', [['data-toggle', 2], ['data-target', 2], ['data-dismiss', 1]]],
      ['widgets-e-expressoes-v4.xml', '2 seções e 3 widgets no XML.', []],
      ['personalizacoes-v4.xml', '1 seção e 1 widget no XML.', [['data-toggle', 1]]],
    ];
    for (const [name, counts, attributes] of fixtures) {
      const buffer = await readFile(new URL('./fixtures/migration/' + name, import.meta.url));
      await picker.setInputFiles({ name, mimeType: 'application/xml', buffer });
      await page.getByText(counts, { exact: true }).waitFor();
      await page.getByText('4.6.2', { exact: true }).waitFor();
      const changes = page.locator('sl-migration-panel section li');
      assert.deepEqual(await changes.allTextContents(), attributes.map(([attr, count]) => attr + ': ' + count));
      assert.equal(await page.locator('sl-migration-panel [role="alert"]').count(), 0);
      if (name === 'personalizacoes-v4.xml') {
        await page.getByText('2 scripts sem versão', { exact: false }).waitFor();
        assert.equal(requests.some(url => url.includes('teste-migracao-personalizado.js')), false);
      }
    }
    const jqueryFixture = await readFile(new URL('./fixtures/migration/jquery-ajax-v4.xml', import.meta.url));
    await picker.setInputFiles({ name: 'jquery-ajax-v4.xml', mimeType: 'application/xml', buffer: jqueryFixture });
    await page.getByText('jQuery: 1 referência(s) externa(s) e 1 script(s) no XML com indícios de uso.', { exact: true }).waitFor();
    await page.getByText('Ajax: 1 script(s) com chamadas no estilo jQuery e 1 com XMLHttpRequest.', { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => window.migrationExecuted), undefined);
    assert.equal(requests.some(url => /jquery(?:-ui)?\.min\.js|old-api/.test(url)), false);

    await picker.setInputFiles(input(wrapper(
      '<script src="/js/jquery.min.js"/><script>jQuery(".post").addClass("carregado");</script>'
    )));
    await page.getByText('Sem indícios explícitos de Ajax legado.', { exact: true }).waitFor();
    await page.getByText('jQuery: 1 referência(s) externa(s) e 1 script(s) no XML com indícios de uso.', { exact: true }).waitFor();

    await picker.setInputFiles(input(wrapper('<script>new XMLHttpRequest();</script>')));
    await page.getByText('Sem indícios explícitos de jQuery.', { exact: true }).waitFor();
    await page.getByText('Ajax: 0 script(s) com chamadas no estilo jQuery e 1 com XMLHttpRequest.', { exact: true }).waitFor();
    const projectFixture = await readFile(new URL('../../src/blogger/templates/template_tecnologia-mag-tech.xml', import.meta.url));
    await picker.setInputFiles({ name: 'template_tecnologia-mag-tech.xml', mimeType: 'application/xml', buffer: projectFixture });
    await page.getByText('5.3.3', { exact: true }).waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
    assert.deepEqual(errors, []);
    console.log('Diagnóstico XML aprovado em viewport de ' + width + ' px');
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
}
