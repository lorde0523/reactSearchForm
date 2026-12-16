import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'
import pixelmatch from 'pixelmatch'

const file = resolve(process.argv[2] || 'work/design-inventory.json')
const config = JSON.parse(readFileSync(file, 'utf8'))
const output = join(dirname(file), 'report')
mkdirSync(output, { recursive: true })
const failures = []
const checks = []
const ids = new Set(['full'])
const { elements, sections = [], viewport, url } = config
if (!elements?.length || !viewport?.width || !viewport.height || !url) {
  throw Error('url, viewport, elements 필수')
}
for (const item of [...elements, ...sections]) {
  if (!/^[a-zA-Z0-9_-]+$/.test(item.id || '') || ids.has(item.id) || !item.selector) {
    throw Error('ID 중복 또는 잘못된 항목 ' + item.id)
  }
  ids.add(item.id)
}

function compare(id, bytes, reference, limit) {
  writeFileSync(join(output, id + '.png'), bytes)
  try {
    if (!Number.isFinite(limit) || limit < 0 || limit > 1) throw Error('차이율 범위 오류')
    const expected = PNG.sync.read(readFileSync(resolve(dirname(file), reference)))
    const actual = PNG.sync.read(bytes)
    const { width, height } = expected
    if (width !== actual.width || height !== actual.height) {
      throw Error('크기 불일치 ' + width + 'x' + height + ' / ' + actual.width + 'x' + actual.height)
    }
    const diff = new PNG({ width, height })
    const ratio = pixelmatch(expected.data, actual.data, diff.data, width, height, { threshold: 0.1 }) / (width * height)
    writeFileSync(join(output, id + '.diff.png'), PNG.sync.write(diff))
    checks.push({ id, ratio, limit })
    if (ratio > limit) failures.push(id + ' 차이율 초과')
  } catch (error) {
    failures.push(id + ' ' + error.message)
  }
}

function checkLabels(id, count, text, labels) {
  checks.push({ id, expected: count, visible: labels.length })
  if (labels.length !== count) failures.push(id + ' 표시 개수 불일치')
  if (text !== undefined && labels.some(label => label !== text)) failures.push(id + ' 문구 불일치')
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
try {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  page.setDefaultTimeout(10000)
  page.on('pageerror', e => failures.push(e.message))
  page.on('console', m => { if (m.type() === 'error') failures.push(m.text()) })
  page.on('response', r => { if (r.status() >= 400) failures.push(r.status() + ' ' + r.url()) })
  page.on('requestfailed', r => failures.push('요청 실패 ' + r.url()))
  await page.goto(url)
  for (const { action, selector } of config.steps || []) {
    if (!['hover', 'click', 'focus', 'waitFor'].includes(action)) throw Error('지원하지 않는 동작 ' + action)
    await page.locator(selector)[action]()
  }
  await page.evaluate(async () => {
    const images = [...document.images]
    images.forEach(img => { img.loading = 'eager' })
    await Promise.allSettled(images.map(img => img.decode()))
    await document.fonts.ready
  })
  failures.push(...await page.evaluate(() => {
    const errors = [...document.images].filter(img => !img.naturalWidth).map(img => '이미지 실패 ' + img.src)
    if (document.documentElement.scrollWidth > innerWidth) errors.push('가로 스크롤')
    return errors
  }))
  for (const { id, selector, count, text } of elements) {
    const nodes = page.locator(selector)
    const labels = await nodes.evaluateAll(list => list.filter(el => {
      const style = getComputedStyle(el)
      return el.getClientRects().length && el.getBoundingClientRect().width > 0 &&
        el.getBoundingClientRect().height > 0 && style.visibility === 'visible' &&
        el.checkVisibility({ checkOpacity: true })
    }).map(el => (el.innerText ?? el.textContent).trim()))
    checkLabels(id, count, text, labels)
  }
  const options = { animations: 'disabled', caret: 'hide' }
  compare('full', await page.screenshot({ ...options, fullPage: true }), config.reference, config.maxDiff ?? 0.01)
  for (const section of sections) {
    try {
      const bytes = await page.locator(section.selector).screenshot(options)
      compare(section.id, bytes, section.reference, section.maxDiff ?? 0.02)
    } catch (error) {
      failures.push(section.id + ' ' + error.message)
    }
  }
} catch (error) {
  failures.push(error.message)
} finally {
  await browser.close()
}
const report = { checks, failures, manual: config.manual || [] }
writeFileSync(join(output, 'report.json'), JSON.stringify(report, null, 2))
console.log(report)
if (failures.length) process.exitCode = 1
