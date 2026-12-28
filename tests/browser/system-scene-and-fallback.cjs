const path = require('node:path');
const fs = require('node:fs');
const outputDir = process.env.CAMPUS_TEST_OUTPUT || path.join(require('node:os').tmpdir(), 'campus-browser-checks');
fs.mkdirSync(outputDir, { recursive: true });
const { launchBrowser, STUDENT_WEB } = require('./system-support.cjs');
const assert = require('node:assert/strict');
const BASE = STUDENT_WEB;

// 通用：登录态+ 监听未处理 rejection 与 WebGL 上下文。
async function seedContext(page) {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'browser-test-only');
    localStorage.setItem('userInfo', JSON.stringify({ id: 9, nickname: '测试同学' }));
    window.__rejections = [];
    window.addEventListener('unhandledrejection', (e) => {
      window.__rejections.push(String((e.reason && e.reason.message) || e.reason));
    });
    window.__gl = { created: 0, lost: 0 };
    const orig = HTMLCanvasElement.prototype.getContext;
    const contexts = new WeakSet();
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      const context = orig.apply(this, [type, ...rest]);
      if (context && /webgl/i.test(type) && !contexts.has(this)) {
        contexts.add(this);
        window.__gl.created += 1;
        this.addEventListener('webglcontextlost', () => { window.__gl.lost += 1; });
      }
      return context;
    };
  });
}
// 页面所有接口的兜底 200，避免空数据请求报错。
async function stubApi(page, extra = () => false) {
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    if (!p.startsWith('/api/')) return route.continue();
    if (await extra(route, p, url)) return true;
    let data = {};
    if (p.endsWith('/list')) data = { list: [], total: 0 };
    else if (p.endsWith('/conversations') || p.endsWith('/sessions') || p.endsWith('/subjects') || p.endsWith('/today') || p.endsWith('/messages')) data = [];
    else if (p.endsWith('/unread-count')) data = { count: 0 };
    else if (p.endsWith('/ws-ticket')) data = { ticket: 'test' };
    return route.fulfill({ json: { code: 200, data } });
  });
}
(async () => {
  const browser = await launchBrowser();
  const passed = [];

  // ---------- A. Monaco CDN 被拦截：降级 textarea，可编辑/选语言/可提交，无未处理 rejection ----------
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedContext(page);
    await page.route('**/cdn.jsdelivr.net/**', (route) => route.abort());
    const writes = [];
    await stubApi(page, async (route, p) => {
      if (route.request().method() !== 'GET') writes.push({ p, data: route.request().postDataJSON() });
      if (p === '/api/ai/code-fix') { await route.fulfill({ json: { code: 200, data: '**问题定位**：缺少分号导致编译失败。\n\n修复后即可运行。' } }); return true; }
      return false;
    });
    await page.goto(`${BASE}/ai/code`);
    await page.locator('.codefix').waitFor();
    // Monaco 加载失败后必须出现可用的 textarea，且不挂载 Monaco。
    await page.locator('.plain-code-editor').waitFor({ state: 'visible' });
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.monaco-editor').count(), 0, 'Monaco 不应在 CDN 失败时挂载');
    await page.locator('.plain-code-editor').fill('def foo()\n    print("hi")');
    // 切换语言为 Python。
    await page.locator('.codefix .el-select').first().click();
    await page.locator('.el-select-dropdown:visible .el-select-dropdown__item').filter({ hasText: 'python' }).first().click();
    await page.getByRole('button', { name: '开始纠错' }).click();
    await page.locator('.result.md-body').waitFor();
    const resultText = await page.locator('.result.md-body').innerText();
    assert.match(resultText, /问题定位/);
    assert.equal(writes.filter((x) => x.p === '/api/ai/code-fix').length, 1, '纠错请求只应发送一次');
    assert.deepEqual(await page.evaluate(() => window.__rejections), [], '不得出现未处理 Promise rejection');
    assert.equal(new URL(page.url()).pathname, '/ai/code');
    await page.screenshot({ path: path.join(outputDir, 'system-codefix-textarea.png') });
    passed.push('Monaco 失败降级 textarea，可编辑/选语言/提交且无未处理 rejection');
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ---------- B. 编辑器资源挂起时离开页面：取消加载，无残留 rejection，首页仍可用 ----------
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedContext(page);
    // 永不返回，模拟资源卡住；页面离开时必须主动取消。
    await page.route('**/cdn.jsdelivr.net/**', () => new Promise(() => {}));
    await stubApi(page);
    await page.goto(`${BASE}/ai/code`);
    await page.locator('.codefix').waitFor();
    await page.locator('.plain-code-editor').waitFor({ state: 'visible' }); // 加载中也能直接用基础编辑器
    await page.waitForTimeout(250);
    await page.locator('a.header-brand[href="/"]').first().click();
    await page.locator('a.hero-3d').waitFor();
    await page.waitForTimeout(700);
    assert.deepEqual(await page.evaluate(() => window.__rejections), [], '离开页面取消加载不得产生 rejection');
    passed.push('编辑器加载挂起时离开页面可安全取消');
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ---------- C. 503 维护模式：打开维护页，不清 token；恢复后可返回 ----------
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedContext(page);
    let maintenance = false;
    await stubApi(page, async (route, p) => {
      if (maintenance) { await route.fulfill({ status: 503, json: { code: 503, message: '系统维护中，请稍后再试' } }); return true; }
      if (p === '/api/home/aggregate') { await route.fulfill({ json: { code: 200, data: {} } }); return true; }
      return false;
    });
    await page.goto(`${BASE}/activity`);
    await page.locator('.activity-page').waitFor();
    maintenance = true;
    await page.getByPlaceholder('搜索活动…').press('Enter');
    await page.locator('.maintenance-page').waitFor();
    assert.equal(new URL(page.url()).pathname, '/maintenance');
    assert.equal(await page.evaluate(() => localStorage.getItem('token')), 'browser-test-only', '503 不得清除登录');
    await page.screenshot({ path: path.join(outputDir, 'system-maintenance.png') });
    maintenance = false;
    await page.getByRole('button', { name: '刷新重试' }).click();
    await page.locator('.maintenance-page').waitFor({ state: 'hidden' });
    assert.equal(new URL(page.url()).pathname, '/');
    passed.push('503 显示维护页、保留登录、恢复后可返回');
    assert.deepEqual(errors, []);
    await page.close();
  }

  // ---------- D. Re-entering 3D releases its canvas, WebGL context and optional post-processing ----------
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await seedContext(page);
    await stubApi(page);
    const canvasCount = () => page.locator('main[data-state="walking"] canvas').count();
    await page.goto(`${BASE}/campus-3d`); // 仅首次整页加载，之后全部走 SPA 挂载/卸载
    for (let cycle = 1; cycle <= 3; cycle += 1) {
      if (cycle > 1) {
        await page.locator('a.hero-3d[href="/campus-3d"]').click(); // 从首页 SPA 重新进入
      }
      await page.locator('main[data-state="walking"] canvas').waitFor();
      assert.equal(await canvasCount(), 1, `第 ${cycle} 次进入应只有 1 个 canvas`);
      await page.getByRole('button', { name: '暂停漫游' }).click();
      const modes = ['流畅', '高清', '极致', '自动画质'];
      // Also unmount a live post-processing pass, without switching back first.
      if (cycle === 3) modes.unshift(modes.pop());
      for (const quality of modes) {
        await page.getByRole('button', { name: quality }).click();
        assert.equal(await page.getByRole('button', { name: quality }).getAttribute('aria-pressed'), 'true');
        await page.setViewportSize({ width: quality === '流畅' ? 1280 : 1440, height: quality === '流畅' ? 800 : 1000 });
        await page.waitForTimeout(120);
      }
      await page.getByRole('button', { name: '继续漫游' }).click();
      // SPA 内退出（不刷新页面），触发 onBeforeUnmount 销毁。
      await page.getByRole('link', { name: '返回首页' }).click();
      await page.waitForTimeout(300);
      assert.equal(await canvasCount(), 0, `第 ${cycle} 次退出后 canvas 应被移除`);
    }
    await page.waitForFunction(() => window.__gl.lost === 3);
    const gl = await page.evaluate(() => window.__gl);
    assert.equal(gl.created, 3, `3 次进入应只创建 3 个 WebGL 上下文，实际 ${gl.created}`);
    assert.equal(gl.lost, 3, `3 次退出应释放 3 个 WebGL 上下文，实际 ${gl.lost}`);
    passed.push('重复进出 3D 正常释放 canvas 和 WebGL 上下文，四档画质与窗口缩放正常');
    assert.deepEqual(errors, []);
    await page.close();
  }

  console.log(JSON.stringify({ passed, outputDir }, null, 2));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
