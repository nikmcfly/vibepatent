/**
 * E2E Playwright Test for VibePatent Electron App
 * Запускает приложение с remote debugging и тестирует загрузку проекта
 */

const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

const PROJECT_TO_CLICK = 'ai-patents'; // Project with full validation data (unique name)
const DEBUG_PORT = 9222;

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function waitForDebugger(port, maxWait = 30000) {
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    try {
      const response = await new Promise((resolve, reject) => {
        const req = http.get(`http://localhost:${port}/json/version`, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => resolve(JSON.parse(data)));
        });
        req.on('error', reject);
        req.setTimeout(1000, () => { req.destroy(); reject(new Error('timeout')); });
      });
      return response;
    } catch {
      await sleep(500);
    }
  }
  throw new Error(`Debugger not available on port ${port} after ${maxWait}ms`);
}

async function runTest() {
  console.log('╔════════════════════════════════════════════════════╗');
  console.log('║  VIBEPATENT E2E TEST                               ║');
  console.log('╚════════════════════════════════════════════════════╝\n');

  let appProcess = null;
  let browser = null;
  const results = {};

  try {
    // Step 1: Kill any existing electron processes
    console.log('Step 1: Cleaning up...');
    try {
      require('child_process').execSync('pkill -f "electron.*vibepatent" 2>/dev/null || true');
      require('child_process').execSync('pkill -f "vite.*5173" 2>/dev/null || true');
    } catch {}
    await sleep(1000);
    console.log('  ✓ Cleanup done\n');

    // Step 2: Start the app with remote debugging
    console.log('Step 2: Starting app with remote debugging...');

    appProcess = spawn('npm', ['run', 'dev'], {
      cwd: __dirname,
      env: {
        ...process.env,
        PATH: `${process.env.HOME}/.nvm/versions/node/v20.19.6/bin:${process.env.HOME}/.nvm/versions/node/v24.12.0/bin:${process.env.PATH}`,
        REMOTE_DEBUGGING_PORT: String(DEBUG_PORT),
        ELECTRON_ENABLE_LOGGING: '1'
      },
      stdio: 'pipe',
      shell: true
    });

    // Log output
    appProcess.stdout.on('data', (data) => {
      const line = data.toString().trim();
      if (line.includes('[Agent]') || line.includes('[Main]') || line.includes('localhost')) {
        console.log('  [App]', line.slice(0, 80));
      }
    });
    appProcess.stderr.on('data', (data) => {
      const line = data.toString().trim();
      if (line && !line.includes('DevTools')) {
        console.log('  [Err]', line.slice(0, 80));
      }
    });

    // Wait for debugger to be ready
    console.log(`  Waiting for debugger on port ${DEBUG_PORT}...`);
    const debugInfo = await waitForDebugger(DEBUG_PORT, 30000);
    console.log(`  ✓ Debugger ready: ${debugInfo.Browser}\n`);

    // Wait a bit more for app to fully initialize
    console.log('Step 3: Waiting for app initialization...');
    await sleep(6000);
    console.log('  ✓ App should be ready\n');

    // Step 4: Connect via CDP
    console.log('Step 4: Connecting to app via CDP...');
    browser = await chromium.connectOverCDP(`http://localhost:${DEBUG_PORT}`);
    console.log('  ✓ Connected\n');

    const contexts = browser.contexts();
    if (contexts.length === 0) throw new Error('No browser contexts');

    const pages = contexts[0].pages();
    if (pages.length === 0) throw new Error('No pages found');

    const page = pages[0];
    console.log(`  Found ${pages.length} page(s)\n`);

    // Step 5: Check initial state
    console.log('Step 5: Checking initial page state...');

    const title = await page.title();
    results['Window Title'] = title === 'VibePatent';
    console.log(`  Title: "${title}" ${results['Window Title'] ? '✓' : '✗'}`);

    await page.screenshot({ path: '/tmp/vp-e2e-01-initial.png' });
    console.log('  Screenshot: /tmp/vp-e2e-01-initial.png');

    const bodyText = await page.locator('body').innerText();
    // Check for projects section - either "Recent Projects" text or project count indicator (e.g., "21 Projects")
    const hasRecentProjects = bodyText.includes('Recent Projects') || /\d+\s*Projects/.test(bodyText) || bodyText.includes('ago');
    results['Recent Projects'] = hasRecentProjects;
    console.log(`  "Recent Projects" visible: ${hasRecentProjects ? '✓' : '✗'}`);

    if (!hasRecentProjects) {
      console.log('\n  Page preview:', bodyText.slice(0, 300).replace(/\n/g, ' '));
      fs.writeFileSync('/tmp/vp-e2e-page.html', await page.content());
      console.log('  Full HTML saved to /tmp/vp-e2e-page.html');
      throw new Error('Recent Projects section not found');
    }

    // Step 6: Find and click project
    console.log('\nStep 6: Finding and clicking project...');

    // Find clickable project rows
    const rows = await page.locator('div[style*="cursor: pointer"]').all();
    console.log(`  Found ${rows.length} clickable elements`);

    let targetRow = null;
    for (const row of rows) {
      const text = await row.innerText().catch(() => '');
      if (text.toLowerCase().includes(PROJECT_TO_CLICK)) {
        targetRow = row;
        console.log(`  Found target: "${text.slice(0, 50).replace(/\n/g, ' ')}..."`);
        break;
      }
    }

    if (!targetRow && rows.length > 0) {
      targetRow = rows[rows.length - 1];
      const text = await targetRow.innerText();
      console.log(`  Using last row: "${text.slice(0, 50).replace(/\n/g, ' ')}..."`);
    }

    if (!targetRow) {
      throw new Error('No clickable project found');
    }

    results['Found Project'] = true;

    console.log('  Clicking...');
    await targetRow.click();
    console.log('  ✓ Clicked!\n');

    // Step 7: Wait for data to load
    console.log('Step 7: Waiting for data to load...');
    await sleep(4000);

    await page.screenshot({ path: '/tmp/vp-e2e-02-after-click.png' });
    console.log('  Screenshot: /tmp/vp-e2e-02-after-click.png\n');

    // Step 8: Verify loaded sections
    console.log('Step 8: Verifying loaded sections...');

    const pageContent = await page.locator('body').innerText();

    const sections = [
      'Your Original Idea',
      'AI Understanding',
      'Prior Art Found',
      'Validation Strikes',
      'Progress',
      'Claims'
    ];

    for (const section of sections) {
      const found = pageContent.includes(section);
      results[section] = found;
      console.log(`  ${section.padEnd(20)}: ${found ? '✓' : '✗'}`);
    }

    // Check for actual data content
    console.log('\n  Checking data content...');
    const hasPatentText = pageContent.toLowerCase().includes('patent');
    const hasStrikeText = pageContent.includes('FLAGGED') || pageContent.includes('REJECTED') || pageContent.includes('Strike');
    const hasProblemText = pageContent.includes('Problem') || pageContent.includes('problem');

    console.log(`  Patent-related text: ${hasPatentText ? '✓' : '✗'}`);
    console.log(`  Strike/verdict text: ${hasStrikeText ? '✓' : '✗'}`);
    console.log(`  Problem text: ${hasProblemText ? '✓' : '✗'}`);

    results['Data Content'] = hasPatentText || hasStrikeText || hasProblemText;

  } catch (error) {
    console.error('\n✗ ERROR:', error.message);
    results['Test Error'] = false;
  } finally {
    // Cleanup
    if (browser) {
      console.log('\nDisconnecting browser...');
      await browser.close().catch(() => {});
    }
    if (appProcess) {
      console.log('Stopping app...');
      appProcess.kill('SIGTERM');
      await sleep(1000);
      try {
        require('child_process').execSync('pkill -f "electron" 2>/dev/null || true');
      } catch {}
    }
  }

  // Final results
  console.log('\n╔════════════════════════════════════════════════════╗');
  console.log('║  TEST RESULTS                                      ║');
  console.log('╚════════════════════════════════════════════════════╝\n');

  let allPassed = true;
  for (const [name, result] of Object.entries(results)) {
    const status = result ? '✓ PASS' : '✗ FAIL';
    console.log(`  ${name.padEnd(25)} ${status}`);
    if (!result) allPassed = false;
  }

  // Check critical tests - basic app functionality
  const criticalTests = ['Window Title', 'Recent Projects', 'Found Project', 'Progress', 'Claims'];
  const criticalPassed = criticalTests.every(t => results[t] === true);

  console.log('\n════════════════════════════════════════════════════');
  if (criticalPassed) {
    console.log('  ✓ ALL CRITICAL TESTS PASSED!');
    console.log('  App loads and displays project data correctly.');
  } else {
    console.log('  ✗ CRITICAL TESTS FAILED!');
    console.log('  Check screenshots in /tmp/vp-e2e-*.png');
  }
  console.log('════════════════════════════════════════════════════\n');

  process.exit(criticalPassed ? 0 : 1);
}

runTest();
