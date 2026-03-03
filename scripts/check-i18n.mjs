#!/usr/bin/env node
/**
 * i18n 完整性检查脚本
 *
 * 比对 en.json 和 zh.json 的 key 集合，检测：
 * 1. en 有但 zh 缺失的 key
 * 2. zh 有但 en 缺失的 key
 *
 * 用法: node scripts/check-i18n.mjs
 * 退出码: 0 = 通过, 1 = 有差异
 */
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const enPath = resolve(root, 'src/i18n/en.json');
const zhPath = resolve(root, 'src/i18n/zh.json');

function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      keys.push(...flattenKeys(value, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

const en = JSON.parse(readFileSync(enPath, 'utf-8'));
const zh = JSON.parse(readFileSync(zhPath, 'utf-8'));

const enKeys = new Set(flattenKeys(en));
const zhKeys = new Set(flattenKeys(zh));

const missingInZh = [...enKeys].filter((k) => !zhKeys.has(k));
const missingInEn = [...zhKeys].filter((k) => !enKeys.has(k));

let hasError = false;

if (missingInZh.length > 0) {
  console.error(`\n❌ en.json 中有 ${missingInZh.length} 个 key 在 zh.json 中缺失:`);
  for (const key of missingInZh) {
    console.error(`   - ${key}`);
  }
  hasError = true;
}

if (missingInEn.length > 0) {
  console.error(`\n❌ zh.json 中有 ${missingInEn.length} 个 key 在 en.json 中缺失:`);
  for (const key of missingInEn) {
    console.error(`   - ${key}`);
  }
  hasError = true;
}

if (hasError) {
  console.error('\n请修复上述 i18n key 差异。\n');
  process.exit(1);
} else {
  console.log(`✅ i18n 完整性检查通过 (${enKeys.size} keys)`);
}
