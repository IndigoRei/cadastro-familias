// Os aparelhos: iPhone (simulador da Apple, pelo Appium), Android (emulador, pelo adb) e um de mentira, para ensaiar o roteiro sem aparelho.
// Todos fazem o mesmo: abrir um endereço, tocar, arrastar, escrever com o teclado e fotografar. Coordenadas na unidade do aparelho.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';

export const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const roda = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 64e6, timeout: 120000, ...o });

export async function iphone() {
  const id = process.env.UDID, base = 'http://127.0.0.1:4723';
  // http puro: o fetch desiste em 5 minutos, e o começo num iPhone pode esperar o robô da Apple ser compilado
  const pede = (m, p, b) => new Promise((ok, falha) => {
    const d = b ? JSON.stringify(b) : '', q = http.request(base + p, { method: m, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(d) } }, (r) => {
      const l = []; r.on('data', (x) => l.push(x)); r.on('end', () => { let j; try { j = JSON.parse(Buffer.concat(l)); } catch { return falha(new Error(p + ': resposta estranha')); } if (j.value && j.value.error) falha(new Error(`${p.replace(/^\/session\/[^/]+/, '')}: ${j.value.message}`)); else ok(j.value); });
    });
    q.on('error', falha); q.end(d);
  });
  const comeca = () => pede('POST', '/session', { capabilities: { alwaysMatch: {
    platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': id, 'appium:bundleId': 'com.apple.mobilesafari', 'appium:noReset': true, 'appium:shouldTerminateApp': false,
    'appium:newCommandTimeout': 900, 'appium:wdaLaunchTimeout': 800000, 'appium:wdaConnectionTimeout': 800000, 'appium:simulatorStartupTimeout': 600000, 'appium:connectHardwareKeyboard': false, 'appium:forceSimulatorSoftwareKeyboardPresence': true,
    'appium:waitForIdleTimeout': 0, 'appium:waitForQuiescence': false, 'appium:isHeadless': true,
    ...(process.env.WDA ? { 'appium:usePreinstalledWDA': true, 'appium:prebuiltWDAPath': process.env.WDA } : {}), // o robô da Apple já pronto; sem ele, é compilado na hora
  } } });
  let S = '/session/' + (await comeca()).sessionId;
  // o robô da Apple às vezes cai no meio; a página continua aberta no iPhone: liga outro e repete o pedido
  const na = async (m, p, b, vez = 0) => { try { return await pede(m, S + p, b); } catch (e) { if (vez > 1 || !/ECONNRESET|ECONNREFUSED|socket hang up|proxy command|terminated|not started/i.test(e.message)) throw e; console.log('o robô caiu; ligando outro: ' + e.message.slice(0, 120)); await pausa(4000); S = '/session/' + (await comeca()).sessionId; return na(m, p, b, vez + 1); } };
  const faz = (nome, args) => na('POST', '/execute/sync', { script: 'mobile: ' + nome, args: [args] });
  const wda = async (m, p, b) => { const r = await fetch('http://127.0.0.1:8100' + p, { method: m, headers: { 'content-type': 'application/json' }, body: b && JSON.stringify(b) }), j = await r.json(); if (j.value && j.value.error) throw new Error(j.value.message); return j; };
  const acha = (tipo, valor) => na('POST', '/elements', { using: tipo, value: valor }).then((l) => l.map((e) => Object.values(e)[0]));
  const caixa = (e) => na('GET', `/element/${e}/rect`);
  await faz('source', { format: 'json' }).catch(() => {}); // a primeira leitura é a mais lenta: tira do caminho
  return {
    nome: 'iphone', k: () => 1,
    tela: await na('GET', '/window/rect').catch(() => null),
    abrir: async (u) => { roda('xcrun', ['simctl', 'openurl', id, u]); },
    toca: (x, y) => faz('tap', { x, y }),
    arrasta: (x, y1, y2) => faz('dragFromToForDuration', { duration: 0.05, fromX: x, fromY: y1, toX: x, toY: y2 }),
    escreve: async (t) => { const st = await wda('GET', '/status'); await wda('POST', `/session/${st.sessionId}/wda/keys`, { value: Array.from(t), frequency: 30 }); },
    teclado: async () => { const l = await acha('class name', 'XCUIElementTypeKeyboard'); return l.length ? caixa(l[0]) : null; },
    // as teclas que aparecem na tela, com o lugar de cada uma, para tocar como uma pessoa
    teclas: async () => { const m = {}; for (const e of await acha('class name', 'XCUIElementTypeKey')) m[await na('GET', `/element/${e}/attribute/label`)] = await caixa(e); return m; },
    // a tecla azul ou cinza do canto de baixo: "seguinte", "retorno", "ir"
    proxima: async () => { for (const e of await acha('-ios predicate string', "type == 'XCUIElementTypeButton' AND (name IN {'Return', 'Next', 'Next:', 'Go', 'Done'} OR label IN[c] {'seguinte', 'próximo', 'retorno', 'ir', 'next', 'return'})")) { const r = await caixa(e); if (r.y < 300 || !r.width) continue; await faz('tap', { x: r.x + r.width / 2, y: r.y + r.height / 2 }); return true; } return false; },
    acha, caixa, arvore: () => na('GET', '/source'),
    // a dica que o Safari mostra na primeira vez, por cima da página
    dispensa: async () => { for (const e of await acha('accessibility id', 'xmark.circle.fill')) { const r = await caixa(e); await faz('tap', { x: r.x + r.width / 2, y: r.y + r.height / 2 }); await pausa(900); return 'dica do Safari'; } return ''; },
    foto: (f) => { spawnSync('xcrun', ['simctl', 'io', id, 'screenshot', '--type=jpeg', f], { timeout: 60000 }); spawnSync('sips', ['-Z', '1200', f], { timeout: 60000 }); },
    fechar: () => pede('DELETE', S).catch(() => {}),
  };
}

export async function android() {
  const adb = (...a) => roda('adb', a), sh = (c) => roda('adb', ['shell', c]);
  adb('reverse', 'tcp:8080', 'tcp:8080');
  const [w, h] = sh('wm size').trim().split(/\s/).pop().split('x').map(Number);
  return {
    nome: 'android', k: (dpr) => dpr, tela: { width: w, height: h },
    abrir: async (u) => { sh(`am start -W -a android.intent.action.VIEW -d '${u}' com.android.chrome`); },
    toca: async (x, y) => { sh(`input tap ${Math.round(x)} ${Math.round(y)}`); },
    arrasta: async (x, y1, y2) => { sh(`input swipe ${Math.round(x)} ${Math.round(y1)} ${Math.round(x)} ${Math.round(y2)} 350`); },
    // o adb só escreve letra sem acento: a família sai sem acento no Android
    escreve: async (t) => { for (const p of t.split('\n').flatMap((l, i) => (i ? ['\n', l] : [l]))) { if (p === '\n') sh('input keyevent 66'); else if (p) sh(`input text '${p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/'/g, '').replace(/ /g, '%s')}'`); } },
    teclado: async () => (/mInputShown=true/.test(sh('dumpsys input_method')) ? {} : null),
    teclas: async () => ({}),
    proxima: async () => { sh(`input tap ${Math.round(w * 0.918)} ${Math.round(h * (h / w < 1.9 ? 0.88 : 0.904))}`); return true; }, // o canto de baixo do Gboard, medido nas fotos
    arvore: async () => { sh('uiautomator dump /sdcard/tela.xml'); return sh('cat /sdcard/tela.xml'); },
    foto: (f) => { fs.writeFileSync(f, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6, timeout: 60000 })); },
    // um aviso do próprio Chrome por cima da página (notificações, senha, tradução): responde que não
    dispensa: async () => {
      sh('uiautomator dump /sdcard/tela.xml'); const x = sh('cat /sdcard/tela.xml');
      for (const t of ['Não', 'Agora não', 'Não, obrigado', 'Nunca', 'Dispensar', 'Fechar', 'No thanks', 'Not now']) {
        const m = x.match(new RegExp(`(?:text|content-desc)="${t}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`)); if (m && !/localhost|webview/i.test(m[0])) { sh(`input tap ${(+m[1] + +m[3]) >> 1} ${(+m[2] + +m[4]) >> 1}`); return t; }
      }
      return '';
    },
    fechar: async () => {}, sh,
  };
}

export async function imitado() {
  const pastas = ['/opt/npm-tools/node_modules/', '/home/claude/.npm-global/lib/node_modules/'];
  const pw = createRequire(pastas.find((p) => fs.existsSync(p + 'playwright')))('playwright'), nav = await pw.chromium.launch();
  const c = await nav.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'pt-BR' }), p = await c.newPage();
  return { nome: 'imitado', k: () => 1, tela: { width: 390, height: 760 }, abrir: (u) => p.goto(u), toca: (x, y) => p.touchscreen.tap(x, y), arrasta: async (x, y1, y2) => { await p.mouse.wheel(0, y1 - y2); },
    escreve: (t) => p.keyboard.type(t), proxima: async () => { await p.keyboard.press('Enter'); return true; }, teclado: async () => null, teclas: async () => ({}), arvore: async () => '', foto: (f) => p.screenshot({ path: f, type: 'jpeg', quality: 80 }), fechar: () => nav.close() };
}
