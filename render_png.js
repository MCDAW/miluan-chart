const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function sendCDP(ws, id, method, params = {}) {
  return new Promise((resolve, reject) => {
    const handler = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id === id) {
        ws.removeEventListener('message', handler);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function renderAll(jobs) {
  const userDataDir = path.join(__dirname, '.chrome-tmp');
  fs.mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--remote-debugging-port=9233',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: 'ignore' });

  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch('http://127.0.0.1:9233/json/version');
      const data = await res.json();
      if (data.webSocketDebuggerUrl) {
        // get page target
        const list = await (await fetch('http://127.0.0.1:9233/json/list')).json();
        const page = list.find(t => t.type === 'page');
        if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
      }
    } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  if (!wsUrl) {
    proc.kill();
    throw new Error('Could not connect to headless Chrome');
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });

  let seq = 1;
  await sendCDP(ws, seq++, 'Page.enable');
  await sendCDP(ws, seq++, 'Runtime.enable');

  for (const job of jobs) {
    const fileUrl = 'file:///' + job.html.replace(/\\/g, '/');
    await sendCDP(ws, seq++, 'Emulation.setDeviceMetricsOverride', {
      width: job.width || 1640,
      height: 1200,
      deviceScaleFactor: job.scale || 2,
      mobile: false
    });
    await sendCDP(ws, seq++, 'Page.navigate', { url: fileUrl });
    await new Promise(r => setTimeout(r, 800));
    const evalRes = await sendCDP(ws, seq++, 'Runtime.evaluate', {
      expression: 'Math.ceil(document.documentElement.scrollHeight)'
    });
    const fullHeight = evalRes.result.value;
    await sendCDP(ws, seq++, 'Emulation.setDeviceMetricsOverride', {
      width: job.width || 1640,
      height: fullHeight,
      deviceScaleFactor: job.scale || 2,
      mobile: false
    });
    await new Promise(r => setTimeout(r, 300));
    const shot = await sendCDP(ws, seq++, 'Page.captureScreenshot', {
      format: 'png',
      fromSurface: true
    });
    fs.writeFileSync(job.png, Buffer.from(shot.data, 'base64'));
    console.log(`Rendered ${job.png} (${job.width || 1640}x${fullHeight} @${job.scale || 2}x)`);
  }

  ws.close();
  proc.kill();
  await new Promise(r => setTimeout(r, 400));
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}

const ARTIFACT_DIR = 'C:/Users/mayca/.gemini/antigravity/brain/3fc97662-94d9-44e3-a418-51b0c57b24d9';
renderAll([
  {
    html: path.join(__dirname, 'poster_antiques.html'),
    png: path.join(ARTIFACT_DIR, 'miluan_antiques_chart.png'),
    width: 1640,
    scale: 2
  },
  {
    html: path.join(__dirname, 'poster_shop.html'),
    png: path.join(ARTIFACT_DIR, 'miluan_shop_chart.png'),
    width: 1640,
    scale: 1.5
  }
]).catch(err => {
  console.error(err);
  process.exit(1);
});
