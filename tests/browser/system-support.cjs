const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const { resolveEndpoints } = require('./e2e/config.cjs');

// Chromium can use Metal on macOS. Forcing SwiftShader there can stall the
// initial campus render while the browser is decoding the models.
function launchBrowser({ softwareWebGL = process.platform !== 'darwin' } = {}) {
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
  return chromium.launch({
    headless: true,
    executablePath,
    args: softwareWebGL
      ? ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : []
  });
}

module.exports = { ...resolveEndpoints(), chromium, launchBrowser };
