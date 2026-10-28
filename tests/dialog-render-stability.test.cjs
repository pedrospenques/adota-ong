const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { after, before, test } = require('node:test');
const { chromium } = require('@playwright/test');

const root = path.resolve(__dirname, '..');
let browser;
let baseUrl;
let server;

before(async () => {
  server = http.createServer((request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
    if (pathname === '/dialog-state.js') {
      const modulePath = path.join(root, 'web/assets/js/ui/dialog-state.js');
      fs.readFile(modulePath, (error, body) => {
        response.writeHead(error ? 404 : 200, { 'content-type': 'text/javascript; charset=utf-8' });
        response.end(error ? 'Not found' : body);
      });
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<div id="root"></div>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise((resolve) => server?.close(resolve));
});

test('a pending confirmation keeps its DOM node across application renders', async () => {
  const page = await browser.newPage();
  await page.goto(baseUrl);

  const result = await page.evaluate(async () => {
    const { preserveDialogElement, setDialogBusy } = await import('/dialog-state.js');
    const rootElement = document.querySelector('#root');
    const dialog = {};
    rootElement.innerHTML = `
      <div class="dialog-backdrop">
        <button data-action="dialog-cancel">Cancelar</button>
        <button data-action="dialog-confirm">Excluir</button>
      </div>`;
    const originalElement = rootElement.querySelector('.dialog-backdrop');

    setDialogBusy(dialog, rootElement);
    const busyState = {
      cancelDisabled: rootElement.querySelector('[data-action="dialog-cancel"]').disabled,
      confirmDisabled: rootElement.querySelector('[data-action="dialog-confirm"]').disabled,
      confirmText: rootElement.querySelector('[data-action="dialog-confirm"]').textContent,
    };

    rootElement.innerHTML = '<div class="dialog-backdrop"><button data-action="dialog-confirm">Aguarde…</button></div>';
    const currentElement = preserveDialogElement({
      dialog,
      previousDialog: dialog,
      previousElement: originalElement,
      root: rootElement,
    });

    return {
      busyState,
      sameNode: currentElement === originalElement
        && rootElement.querySelector('.dialog-backdrop') === originalElement,
    };
  });

  assert.deepEqual(result.busyState, {
    cancelDisabled: true,
    confirmDisabled: true,
    confirmText: 'Aguarde…',
  });
  assert.equal(result.sameNode, true);
  await page.close();
});
