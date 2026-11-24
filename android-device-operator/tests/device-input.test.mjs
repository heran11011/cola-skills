import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ADB_IME_CANDIDATES,
  encodeBroadcastText,
  inputText,
  pickAdbIme,
  uiDumpCommand
} from '../scripts/lib/adb.mjs'
import { rematchElement } from '../scripts/lib/page.mjs'

test('uiDumpCommand：必须带 --compressed，否则重页面 dump 会把进程打死（exit=137）', () => {
  const cmd = uiDumpCommand()
  assert.match(cmd, /uiautomator dump/)
  assert.match(cmd, /--compressed/)
})

test('pickAdbIme：认得两种包名，且只认已注册的完整 id', () => {
  const both = 'com.sohu.inputmethod.sogou/.SogouIME\ncom.github.uiautomator/.AdbKeyboard\n'
  assert.equal(pickAdbIme(both), 'com.github.uiautomator/.AdbKeyboard')

  const community = 'com.android.adbkeyboard/.AdbIME\n'
  assert.equal(pickAdbIme(community), 'com.android.adbkeyboard/.AdbIME')

  assert.equal(pickAdbIme('com.sohu.inputmethod.sogou/.SogouIME\n'), null)
  assert.equal(pickAdbIme(''), null)
  assert.ok(ADB_IME_CANDIDATES.includes('com.android.adbkeyboard/.AdbIME'))
})

test('encodeBroadcastText：中文走 base64，避免 shell 引号与编码问题', () => {
  const b64 = encodeBroadcastText('猪脚饭 5 元/份 & 加辣')
  assert.equal(Buffer.from(b64, 'base64').toString('utf8'), '猪脚饭 5 元/份 & 加辣')
})

test('inputText：纯 ASCII 不走 IME（不需要任何额外组件）', () => {
  // 没有设备时会抛 NoAdb/AdbFail，但不能是 NonAsciiInput
  try {
    inputText('13800000000')
    assert.ok(true)
  } catch (e) {
    assert.notEqual(e.code, 'NonAsciiInput')
  }
})

test('rematchElement：ref 位移后能按「文案+角色+位置」重新认出来', () => {
  const prevPage = {
    elements: [
      { ref: 'ax:51', role: 'Button', text: '加入购物车', clickable: true, box: { x: 900, y: 2000, w: 300, h: 120 } },
      { ref: 'ax:52', role: 'Button', text: '去结算', clickable: true, box: { x: 900, y: 2200, w: 300, h: 120 } }
    ]
  }
  // 新一帧前面多插了两个节点，序号整体位移，但位置和文案不变
  const page = {
    elements: [
      { ref: 'ax:0', role: 'FrameLayout', text: '', clickable: false, box: { x: 0, y: 0, w: 1080, h: 2408 } },
      { ref: 'ax:53', role: 'Button', text: '加入购物车', clickable: true, box: { x: 900, y: 2000, w: 300, h: 120 } },
      { ref: 'ax:54', role: 'Button', text: '去结算', clickable: true, box: { x: 900, y: 2200, w: 300, h: 120 } }
    ]
  }
  const hit = rematchElement(prevPage, page, 'ax:51')
  assert.ok(hit, '应该能重认到「加入购物车」')
  assert.equal(hit.el.text, '加入购物车')
  assert.equal(hit.el.ref, 'ax:53')
  assert.equal(hit.dist, 0)
})

test('rematchElement：位置差太远的同名元素不算（避免点错行）', () => {
  const prevPage = {
    elements: [{ ref: 'ax:5', role: 'TextView', text: '张三', clickable: true, box: { x: 40, y: 300, w: 400, h: 100 } }]
  }
  const page = {
    elements: [{ ref: 'ax:9', role: 'TextView', text: '张三', clickable: true, box: { x: 40, y: 2000, w: 400, h: 100 } }]
  }
  assert.equal(rematchElement(prevPage, page, 'ax:5'), null)
})

test('rematchElement：非 ax: 的 ref（css/text）不参与重认', () => {
  const prevPage = { elements: [{ ref: 'text:确定', role: 'Button', text: '确定', clickable: true, box: { x: 0, y: 0, w: 10, h: 10 } }] }
  const page = { elements: [{ ref: 'text:确定', role: 'Button', text: '确定', clickable: true, box: { x: 0, y: 0, w: 10, h: 10 } }] }
  assert.equal(rematchElement(prevPage, page, 'text:确定'), null)
})
