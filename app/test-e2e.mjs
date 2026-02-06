/**
 * E2E Test - автоматически кликает на проект и проверяет что данные загрузились
 */

import { _electron as electron } from 'playwright';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PROJECT_TO_TEST = 'vp-bf47f051';

async function runTest() {
  console.log('========================================');
  console.log('  E2E TEST - Electron App');
  console.log('========================================\n');

  // Сначала собираем electron
  console.log('Step 1: Building electron...');

  const build = spawn('npm', ['run', 'build:electron'], {
    cwd: __dirname,
    env: { ...process.env, PATH: `${process.env.HOME}/.nvm/versions/node/v24.12.0/bin:${process.env.PATH}` },
    stdio: 'inherit'
  });

  await new Promise((resolve, reject) => {
    build.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Build failed with code ${code}`));
    });
  });

  console.log('\nStep 2: Starting Vite dev server...');

  const vite = spawn('npm', ['run', 'dev:vite'], {
    cwd: __dirname,
    env: { ...process.env, PATH: `${process.env.HOME}/.nvm/versions/node/v24.12.0/bin:${process.env.PATH}` },
    stdio: 'pipe'
  });

  // Ждём пока Vite стартует
  await new Promise((resolve) => {
    vite.stdout.on('data', (data) => {
      const output = data.toString();
      if (output.includes('Local:') || output.includes('localhost:5173')) {
        resolve();
      }
    });
    setTimeout(resolve, 5000); // fallback
  });

  console.log('Step 3: Launching Electron with Playwright...\n');

  let electronApp;
  let passed = true;
  const results = {};

  try {
    electronApp = await electron.launch({
      args: [path.join(__dirname, 'dist-electron/main.js')],
      env: {
        ...process.env,
        VITE_DEV_SERVER_URL: 'http://localhost:5173'
      }
    });

    const window = await electronApp.firstWindow();

    // Ждём загрузки
    console.log('Step 4: Waiting for app to load...');
    await window.waitForLoadState('domcontentloaded');
    await window.waitForTimeout(3000);

    // Проверяем что мы на главной странице
    const title = await window.title();
    console.log(`  Window title: ${title}`);
    results['App Loaded'] = title === 'VibePatent';

    // Ищем проект в списке
    console.log(`\nStep 5: Looking for project "${PROJECT_TO_TEST}"...`);

    const projectItem = window.locator(`text=${PROJECT_TO_TEST}`).first();
    const exists = await projectItem.isVisible({ timeout: 5000 }).catch(() => false);

    if (!exists) {
      // Попробуем найти любой проект с "vp" в названии
      const anyProject = window.locator('div:has-text("vp")').first();
      const anyExists = await anyProject.isVisible({ timeout: 3000 }).catch(() => false);
      results['Project Found'] = anyExists;
      if (anyExists) {
        console.log('  Found a vp project, clicking...');
        await anyProject.click();
      } else {
        console.log('  No projects found!');
        passed = false;
      }
    } else {
      results['Project Found'] = true;
      console.log('  Found! Clicking...');
      await projectItem.click();
    }

    // Ждём загрузки данных
    await window.waitForTimeout(2000);

    // Проверяем что появились секции
    console.log('\nStep 6: Checking loaded sections...');

    // Проверяем Original Idea
    const originalIdea = await window.locator('text=Your Original Idea').isVisible({ timeout: 3000 }).catch(() => false);
    results['Original Idea Section'] = originalIdea;
    console.log(`  Original Idea: ${originalIdea ? '✓' : '✗'}`);

    // Проверяем AI Understanding
    const aiUnderstanding = await window.locator('text=AI Understanding').isVisible({ timeout: 3000 }).catch(() => false);
    results['AI Understanding Section'] = aiUnderstanding;
    console.log(`  AI Understanding: ${aiUnderstanding ? '✓' : '✗'}`);

    // Проверяем Prior Art
    const priorArt = await window.locator('text=Prior Art Found').isVisible({ timeout: 3000 }).catch(() => false);
    results['Prior Art Section'] = priorArt;
    console.log(`  Prior Art: ${priorArt ? '✓' : '✗'}`);

    // Проверяем Validation Strikes
    const validation = await window.locator('text=Validation Strikes').isVisible({ timeout: 3000 }).catch(() => false);
    results['Validation Section'] = validation;
    console.log(`  Validation Strikes: ${validation ? '✓' : '✗'}`);

    // Проверяем Claims tab
    const claimsTab = await window.locator('button:has-text("Claims")').isVisible({ timeout: 3000 }).catch(() => false);
    results['Claims Tab'] = claimsTab;
    console.log(`  Claims Tab: ${claimsTab ? '✓' : '✗'}`);

    // Делаем скриншот
    console.log('\nStep 7: Taking screenshot...');
    await window.screenshot({ path: '/tmp/vibepatent-test.png', fullPage: true });
    console.log('  Saved to /tmp/vibepatent-test.png');

    // Проверяем консоль на логи [Load]
    console.log('\nStep 8: Checking console logs...');
    const logs = [];
    window.on('console', msg => logs.push(msg.text()));
    await window.waitForTimeout(1000);

    const loadLogs = logs.filter(l => l.includes('[Load]'));
    console.log(`  Found ${loadLogs.length} [Load] log entries`);
    loadLogs.forEach(l => console.log(`    ${l.slice(0, 80)}...`));

  } catch (error) {
    console.error('\nERROR:', error.message);
    passed = false;
  } finally {
    if (electronApp) {
      await electronApp.close();
    }
    vite.kill();
  }

  console.log('\n========================================');
  console.log('  TEST RESULTS');
  console.log('========================================\n');

  for (const [name, result] of Object.entries(results)) {
    const status = result ? '✓ PASS' : '✗ FAIL';
    console.log(`  ${name}: ${status}`);
    if (!result) passed = false;
  }

  console.log('\n========================================');
  if (passed) {
    console.log('  ALL TESTS PASSED! ✓');
  } else {
    console.log('  SOME TESTS FAILED! ✗');
  }
  console.log('========================================\n');

  process.exit(passed ? 0 : 1);
}

runTest().catch(console.error);
