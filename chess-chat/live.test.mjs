import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel:'chrome' })
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:18791/')
  const question = page.locator('#question')
  assert.match(await question.getAttribute('placeholder'),/本机 AI/)
  async function talk(text) {
    await question.fill(text)
    const result = page.waitForResponse(r => r.url().endsWith('/chat'), {timeout:190000})
    await question.press('Enter')
    assert.ok(await question.isDisabled() || await page.locator('.message p').last().innerText() !== text)
    const response = await result
    assert.equal(response.status(),200)
    const {answer} = await response.json()
    assert.ok(answer.length)
    await page.getByText(answer,{exact:true}).waitFor()
    console.log(text,answer)
    return answer
  }
  await talk('今天外面下雪了，我给我的小猫织了条橙色围巾。')
  await page.locator('[data-square=e2]').click()
  await page.locator('[data-square=e4]').click()
  await page.locator('#bottom .status').waitFor()
  assert.match(await talk('还记得我给小猫织的东西是什么颜色的吗？'),/橙|桔|橘/)
  await page.screenshot({path:'build/live.png'})
} finally {await browser.close()}
