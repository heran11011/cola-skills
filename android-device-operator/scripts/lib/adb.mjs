/**
 * ADB 通道：macOS / Windows 通用。只做「原语」，不做业务。
 *
 * 为什么脚本内不用 mobile-mcp：Cola 里默认没有那个 MCP，
 * 而 adb 是唯一在两端都稳定存在的东西。
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { ChannelError } from './cdp.mjs'

const isWin = process.platform === 'win32'
const ADB_NAME = isWin ? 'adb.exe' : 'adb'

let cachedAdb = null

function fromPath() {
  const probe = isWin
    ? spawnSync('where', ['adb'], { encoding: 'utf8', windowsHide: true })
    : spawnSync('which', ['adb'], { encoding: 'utf8' })
  if (probe.status === 0) {
    const first = (probe.stdout || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)[0]
    if (first && existsSync(first)) return first
  }
  return null
}

/** 按「环境变量 → SDK 目录 → PATH」顺序找 adb，找不到返回 null。 */
export function resolveAdb() {
  if (cachedAdb) return cachedAdb

  const explicit = process.env.ADB || process.env.COLA_ADB
  if (explicit && existsSync(explicit)) return (cachedAdb = explicit)

  const candidates = []
  for (const key of ['ANDROID_HOME', 'ANDROID_SDK_ROOT']) {
    const root = process.env[key]
    if (root) candidates.push(path.join(root, 'platform-tools', ADB_NAME))
  }

  if (isWin) {
    const local = process.env.LOCALAPPDATA
    if (local) candidates.push(path.join(local, 'Android', 'Sdk', 'platform-tools', ADB_NAME))
    candidates.push(path.join(homedir(), 'AppData', 'Local', 'Android', 'Sdk', 'platform-tools', ADB_NAME))
    candidates.push('C:\\Android\\platform-tools\\adb.exe')
  } else {
    candidates.push(path.join(homedir(), 'Library', 'Android', 'sdk', 'platform-tools', 'adb'))
    candidates.push('/opt/homebrew/bin/adb', '/usr/local/bin/adb', '/usr/bin/adb')
    candidates.push(path.join(homedir(), 'Android', 'Sdk', 'platform-tools', 'adb'))
  }

  for (const c of candidates) {
    if (existsSync(c) && verify(c)) return (cachedAdb = c)
  }

  const onPath = fromPath()
  if (onPath && verify(onPath)) return (cachedAdb = onPath)

  return null
}

function verify(bin) {
  const r = spawnSync(bin, ['version'], { encoding: 'utf8', windowsHide: true, timeout: 8000 })
  return r.status === 0 && /Android Debug Bridge/i.test(`${r.stdout}${r.stderr}`)
}

/** 同步跑一条 adb 命令。失败不抛，交给调用方按 code 判断。 */
export function adb(args, { timeout = 20000, input } = {}) {
  const bin = resolveAdb()
  if (!bin) {
    throw new ChannelError(
      'NoAdb',
      '找不到 adb',
      isWin
        ? '装 Android SDK Platform-Tools 并把 platform-tools 目录加进 PATH，或设置 ADB 环境变量指向 adb.exe'
        : 'macOS: brew install --cask android-platform-tools；或设置 ADB 环境变量指向 adb 二进制'
    )
  }
  const r = spawnSync(bin, args, {
    encoding: 'utf8',
    timeout,
    input,
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024
  })
  if (r.error?.code === 'ETIMEDOUT') {
    throw new ChannelError('AdbTimeout', `adb ${args[0]} 超时（${timeout}ms）`)
  }
  return { code: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' }
}

export function adbText(args, opts) {
  const r = adb(args, opts)
  if (r.code !== 0) {
    throw new ChannelError(
      'AdbFail',
      `adb ${args.join(' ')} 失败（exit ${r.code}）：${(r.stderr || r.stdout).trim().slice(0, 300)}`
    )
  }
  return r.stdout
}

/** 列出已连接且已授权的设备。 */
export function devices() {
  const out = adbText(['devices', '-l'])
  return out
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [serial, state, ...rest] = line.split(/\s+/)
      const meta = {}
      for (const kv of rest) {
        const i = kv.indexOf(':')
        if (i > 0) meta[kv.slice(0, i)] = kv.slice(i + 1)
      }
      return { serial, state, model: meta.model ?? null }
    })
}

export function requireDevice(serial) {
  const list = devices()
  const chosen = serial ? list.find((d) => d.serial === serial) : list.find((d) => d.state === 'device')
  if (!chosen) {
    const unauthorized = list.find((d) => d.state === 'unauthorized')
    if (unauthorized) {
      throw new ChannelError(
        'Unauthorized',
        `设备 ${unauthorized.serial} 未授权`,
        '在手机上点「允许 USB 调试」，然后再跑一次'
      )
    }
    throw new ChannelError(
      'NoDevice',
      list.length ? `没有可用设备（状态：${list.map((d) => `${d.serial}=${d.state}`).join(', ')}）` : '没有连接任何安卓设备',
      '插上数据线、开「USB 调试」，然后 `adb devices` 应出现 device'
    )
  }
  if (chosen.state !== 'device') {
    throw new ChannelError('DeviceNotReady', `设备状态是 ${chosen.state}`, '手机上确认授权弹窗')
  }
  return chosen
}

export function shell(cmd, { serial } = {}) {
  const args = serial ? ['-s', serial, 'shell', cmd] : ['shell', cmd]
  return adbText(args)
}

export function forward(port, socketName, { serial } = {}) {
  const args = serial ? ['-s', serial, 'forward'] : ['forward']
  adbText([...args, `tcp:${port}`, `localabstract:${socketName}`])
  return `tcp:${port} -> localabstract:${socketName}`
}

export function removeForward(port, { serial } = {}) {
  const args = serial ? ['-s', serial, 'forward'] : ['forward']
  adb([...args, '--remove', `tcp:${port}`])
}

/** 找某个包名的 pid（微信的 WebView devtools socket 名依赖它）。 */
export function pidof(pkg, { serial } = {}) {
  const args = serial ? ['-s', serial, 'shell'] : ['shell']
  const r = adb([...args, `pidof ${pkg}`])
  if (r.code === 0) {
    const pid = r.stdout.trim().split(/\s+/)[0]
    if (pid) return pid
  }
  // 老系统没有 pidof
  const ps = adb([...args, 'ps -A'])
  const out = ps.code === 0 ? ps.stdout : adb([...args, 'ps']).stdout
  for (const line of out.split(/\r?\n/)) {
    if (line.includes(pkg)) {
      const m = line.trim().match(/^\S+\s+(\d+)/)
      if (m) return m[1]
    }
  }
  return null
}

/** 列出 /proc/net/unix 里的 devtools socket，判断调试开关是否生效。 */
export function devtoolsSockets({ serial } = {}) {
  const out = shell('cat /proc/net/unix', { serial })
  const names = new Set()
  for (const line of out.split(/\r?\n/)) {
    const m = line.match(/(@?[\w.@:-]*devtools[\w.@:-]*)/i)
    if (m) names.add(m[1].replace(/^@/, ''))
  }
  return [...names]
}

export function tap(x, y, { serial } = {}) {
  shell(`input tap ${Math.round(x)} ${Math.round(y)}`, { serial })
}

export function swipe(x1, y1, x2, y2, ms = 300, { serial } = {}) {
  shell(`input swipe ${Math.round(x1)} ${Math.round(y1)} ${Math.round(x2)} ${Math.round(y2)} ${ms}`, { serial })
}

export function keyevent(code, { serial } = {}) {
  shell(`input keyevent ${code}`, { serial })
}

/** 只在 ASCII 场景用 `input text`；中文/emoji 走 IME 广播（见 inputText）。 */
export function inputTextAscii(text, { serial } = {}) {
  shell(`input text ${quoteForShell(text)}`, { serial })
}

/**
 * 给 device 通道补上中文输入。
 *
 * 顺序：
 *   1. 纯 ASCII → `input text`（最省事，不需要任何额外组件）
 *   2. 装了 ADBKeyboard 系 IME → 切 IME + `am broadcast -a ADB_INPUT_B64 --es msg <base64>`，用完切回原输入法
 *   3. 都没有 → NonAsciiInput，并给出可执行的修复命令
 *
 * 注意：广播前必须让目标输入框处于聚焦状态（先 click），且 IME 切换是全局副作用，
 * 所以这里会记下原输入法并在完成后还原，避免把用户手机停在奇怪的键盘上。
 */
export function inputText(text, { serial } = {}) {
  const str = String(text ?? '')
  if (/^[\x20-\x7E\n\t]*$/.test(str)) {
    inputTextAscii(str, { serial })
    return { via: 'input-text' }
  }

  const ime = findAdbIme({ serial })
  if (!ime) {
    throw new ChannelError(
      'NonAsciiInput',
      '这台机器上没有可用的 ADB 输入法，`input text` 又只吃 ASCII',
      '二选一：① 装一次 AdbKeyboard（https://github.com/senzhk/ADBKeyBoard/releases，adb install 后自动可用）；' +
        '② 该页面是 H5 就改走 webview 通道（直接写 value，中文无压力）；③ 让用户自己输入'
    )
  }

  const prev = currentIme({ serial })
  setIme(ime, { serial })
  try {
    shell(`am broadcast -a ADB_INPUT_B64 --es msg ${quoteForShell(encodeBroadcastText(str))}`, { serial })
    // 广播是异步的，立刻切回输入法会把这次输入截断
    syncWait(400)
  } finally {
    if (prev && prev !== ime) setIme(prev, { serial })
  }
  return { via: 'ime-broadcast', ime }
}

/** ADBKeyboard 系列的两种包名（社区版 / uiautomator2 里带的那份）。 */
export const ADB_IME_CANDIDATES = ['com.android.adbkeyboard/.AdbIME', 'com.github.uiautomator/.AdbKeyboard']

/** 从 `ime list -s -a` 的输出里挑一个可用的 ADB 输入法。 */
export function pickAdbIme(listOutput) {
  const lines = String(listOutput || '').split(/\r?\n/).map((s) => s.trim())
  for (const want of ADB_IME_CANDIDATES) {
    if (lines.some((l) => l === want || l.startsWith(`${want.split('/')[0]}/`))) return want
  }
  return null
}

export function encodeBroadcastText(text) {
  return Buffer.from(String(text), 'utf8').toString('base64')
}

/** 当前默认输入法，用作还原。 */
export function currentIme({ serial } = {}) {
  const r = adb(serial ? ['-s', serial, 'shell', 'settings get secure default_input_method'] : ['shell', 'settings get secure default_input_method'])
  const v = (r.stdout || '').trim()
  return v && v !== 'null' ? v : null
}

export function listImes({ serial } = {}) {
  const r = adb(serial ? ['-s', serial, 'shell', 'ime list -s -a'] : ['shell', 'ime list -s -a'])
  return r.code === 0 ? r.stdout : ''
}

/** 已装且已注册的 ADB 输入法；没有返回 null。 */
export function findAdbIme({ serial } = {}) {
  try {
    return pickAdbIme(listImes({ serial }))
  } catch {
    return null
  }
}

export function setIme(ime, { serial } = {}) {
  const s = serial ? ['-s', serial] : []
  adb([...s, 'shell', `ime enable ${ime}`])
  adb([...s, 'shell', `ime set ${ime}`])
}

function syncWait(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
  } catch {
    const until = Date.now() + ms
    while (Date.now() < until) {}
  }
}

function quoteForShell(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`
}

/** 当前前台 Activity，用于判断页面归属。 */
export function currentFocus({ serial } = {}) {
  const args = serial ? ['-s', serial, 'shell'] : ['shell']
  const r = adb([...args, 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp"'])
  return (r.stdout || '').trim()
}

export function screenSize({ serial } = {}) {
  const out = shell('wm size', { serial })
  const m = out.match(/Override size:\s*(\d+)x(\d+)/) || out.match(/Physical size:\s*(\d+)x(\d+)/)
  return m ? { width: Number(m[1]), height: Number(m[2]) } : null
}

const DUMP_PATH = '/sdcard/cola_ui_dump.xml'

/**
 * 无障碍树 dump 参数。
 *
 * 为什么必须带 `--compressed`：不压缩时系统会把整棵树（含大量空节点）序列化进
 * 一个巨大的临时文件，实测重页面会直接把进程打死（exit=137，logcat 里
 * `DumpCommand` + `RuntimeException: Bad file descriptor`）。加了开关后同一页面稳定成功，
 * 体积也从几百 KB 掉到几十 KB。
 */
export function uiDumpCommand(dumpPath = DUMP_PATH) {
  return `uiautomator dump --compressed ${dumpPath}`
}

/** 拉一份无障碍树 XML。注意：会占用 UiAutomation，别和 Appium/uiautomator 并发。 */
export function uiXml({ serial } = {}) {
  const s = serial ? ['-s', serial] : []
  let lastErr = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    const dump = adb([...s, 'shell', uiDumpCommand()], { timeout: 30000 })
    if (dump.code === 0) {
      const r = adb([...s, 'exec-out', `cat ${DUMP_PATH}`], { timeout: 30000 })
      if (r.code === 0 && r.stdout.includes('<hierarchy')) return r.stdout
      lastErr = '拉取 UI XML 失败或内容不完整'
    } else {
      lastErr = (dump.stderr || dump.stdout).trim().slice(0, 200)
    }
    // 息屏时 dump 经常失败：唤醒再试一次，而不是直接把 UiDumpFail 甩给调用方
    if (attempt === 0) {
      adb([...s, 'shell', 'input keyevent KEYCODE_WAKEUP'])
      adb([...s, 'shell', 'dumpsys power | grep -m1 mWakefulness='])
      sleepSync(400)
    }
  }
  throw new ChannelError(
    'UiDumpFail',
    `uiautomator dump 失败：${lastErr}`,
    '确认屏幕已解锁；若另一进程占用 UiAutomation（Appium/uiautomator2），先停掉它'
  )
}

function sleepSync(ms) {
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
  } catch {
    const until = Date.now() + ms
    while (Date.now() < until) {}
  }
}

function decodeEntities(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&')
}

/** 极简 XML 解析：只要 text / content-desc / bounds / clickable。 */
export function parseUiNodes(xml) {
  const nodes = []
  const nodeRe = /<node\b([^>]*?)\/?>/g
  let m
  let i = 0
  while ((m = nodeRe.exec(xml))) {
    const attrs = {}
    const attrRe = /([\w:-]+)="([^"]*)"/g
    let a
    while ((a = attrRe.exec(m[1]))) attrs[a[1]] = decodeEntities(a[2])
    const text = (attrs.text || '').trim()
    const desc = (attrs['content-desc'] || '').trim()
    const label = text || desc
    const b = (attrs.bounds || '').match(/\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/)
    const box = b
      ? { x: +b[1], y: +b[2], w: +b[3] - +b[1], h: +b[4] - +b[2] }
      : null
    const clickable = attrs.clickable === 'true'
    if (label || clickable) {
      nodes.push({
        ref: `ax:${i}`,
        role: (attrs.class || '').split('.').pop() || 'node',
        text: label,
        clickable,
        box,
        raw: attrs
      })
    }
    i++
  }
  return nodes
}
