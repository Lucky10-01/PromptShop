import { useCallback, useEffect, useRef, useState } from 'react'
import WebGLFluid from 'webgl-fluid'
import { Copy, Check, CornerDownLeft, History, ArrowUpRight, RefreshCw } from 'lucide-react'
import { MODELS, generatePrompt, getModel, type ModelId } from './lib/promptEngine'
import './App.css'

interface HistoryItem {
  id: number
  time: string
  model: ModelId
  input: string
  result: string
}

type Phase = 'idle' | 'generating' | 'result'

interface Ripple {
  id: number
  x: number
  y: number
}

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem('prompt-forge-history')
    if (!raw) return []
    const parsed = JSON.parse(raw) as HistoryItem[]
    return Array.isArray(parsed) ? parsed.slice(0, 24) : []
  } catch {
    return []
  }
}

function nowTime() {
  return new Date().toLocaleTimeString('zh-CN', { hour12: false })
}

export default function App() {
  const [model, setModel] = useState<ModelId>('deepseek')
  const [input, setInput] = useState('')
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory())
  const [menuOpen, setMenuOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [ripples, setRipples] = useState<Ripple[]>([])
  const [fluidReady, setFluidReady] = useState(false)
  const [heroScale, setHeroScale] = useState(1)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)

  const current = getModel(model)
  const flipped = phase === 'result'

  // WebGL 流体水面（PavelDoGreat/WebGL-Fluid-Simulation，自带尺寸管理与持续彩色流动）
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    try {
      WebGLFluid(canvas, {
        TRIGGER: 'click',
        IMMEDIATE: true,
        AUTO: true,
        INTERVAL: 2200,
        DENSITY_DISSIPATION: 0.982,
        VELOCITY_DISSIPATION: 0.28,
        CURL: 24,
        SPLAT_RADIUS: 0.34,
        SPLAT_FORCE: 5600,
        COLORFUL: true,
        COLOR_UPDATE_SPEED: 8,
        SHADING: true,
        TRANSPARENT: true,
        BACK_COLOR: { r: 0, g: 0, b: 0 },
        BLOOM: true,
        BLOOM_INTENSITY: 0.8,
        BLOOM_THRESHOLD: 0.5,
      })
      setFluidReady(true)
    } catch {
      setFluidReady(false)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('prompt-forge-history', JSON.stringify(history))
    } catch {
      /* storage unavailable */
    }
  }, [history])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  // 标题舞台基准 1420px 宽，按视口自适应缩放（口框内部维持 600×500 比例）
  useEffect(() => {
    const fit = () => {
      const isResult = phase === 'result'
      const available = window.innerWidth - (isResult ? 560 : 100)
      const scale = Math.min(1, Math.max(0.34, available / 1000))
      setHeroScale(scale)
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [phase])

  const generate = useCallback(() => {
    const text = input.trim()
    if (!text || phase === 'generating') return
    setPhase('generating')
    setCopied(false)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      const out = generatePrompt(text, model)
      setResult(out)
      setPhase('result')
      setHistory((prev) =>
        [{ id: Date.now(), time: nowTime(), model, input: text, result: out }, ...prev].slice(0, 24),
      )
      window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 120)
    }, 1150)
  }, [input, model, phase])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      generate()
    }
  }

  const copy = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = result
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  const restore = (item: HistoryItem) => {
    setModel(item.model)
    setInput(item.input)
    setResult(item.result)
    setPhase('result')
    setCopied(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // 点击任意空白处：触发水面流体扰动 + 多层 DOM 波纹
  const onBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement
    if (el.closest('[data-no-ripple]')) return
    const id = Date.now() + Math.random()
    setRipples((prev) => [...prev, { id, x: e.clientX, y: e.clientY }])
    window.setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== id)), 1400)
  }

  return (
    <div className={`app ${fluidReady ? 'fluid-on' : ''}`} onClick={onBackgroundClick}>
      {/* 流动水面背景（WebGL 流体，点击产生涟漪扰动；CSS 流光兜底） */}
      <canvas ref={canvasRef} className="fluid-canvas" aria-hidden="true" />
      <div className="paper-wash" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      {/* 多层涟漪 */}
      {ripples.map((r) => (
        <span key={r.id} className="ripple-group" style={{ left: r.x, top: r.y }} aria-hidden="true">
          <i className="ring r1" /><i className="ring r2" /><i className="ring r3" />
          <i className="ring-core" />
        </span>
      ))}

      <header className="topbar" data-no-ripple>
        <div className="brand">
          <span className="brand-seal">词</span>
          <span className="brand-text">
            <strong>提示词工坊</strong>
            <em>PROMPT ATELIER</em>
          </span>
        </div>

        <div className="model-select">
          <span className="field-label">目标模型 / MODEL</span>
          <button className="model-trigger" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen}>
            <span className="model-glyph" style={{ color: current.color }}>{current.short}</span>
            <span className="model-name">{current.name}</span>
            <span className="model-caret">▾</span>
          </button>
          {menuOpen && (
            <div className="model-menu">
              {MODELS.map((m, i) => (
                <button
                  key={m.id}
                  className={`model-option ${m.id === model ? 'active' : ''}`}
                  onClick={() => { setModel(m.id); setMenuOpen(false) }}
                >
                  <span className="option-index">{String(i + 1).padStart(2, '0')}</span>
                  <span className="option-glyph" style={{ color: m.color }}>{m.short}</span>
                  <span className="option-name">{m.name}</span>
                  <span className="option-tag">{m.tagline}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className={`stage ${phase === 'result' ? 'has-result' : ''}`}>
        <div className="stage-left">
          <div className="eyebrow"><span>NO.01</span><i />把想法，译成 AI 听得懂的语言</div>

          <div className="title-scaler" style={{ ['--s' as string]: heroScale }}>
          <div className="title-row">
            <span className="title-hint">提示</span>
            <span className="ci-stage" style={{ ['--glow' as string]: current.glow }}>
              <span className={`ci-flip ${flipped ? 'flipped' : ''}`}>
                {/* 手绘"词"字：讠 + 司，"司"内的口由 600×500 输入框本身构成 */}
                <svg className="ci-glyph" viewBox="0 0 1000 800" aria-hidden="true">
                  <g className="strokes">
                    {/* 讠：点 + 横折提 */}
                    <path d="M 122 208 L 168 262" className="dot" />
                    <path d="M 92 352 L 222 352 L 122 646 L 222 606" />
                    {/* 司：外框横折钩 + 内部短横 */}
                    <path d="M 232 168 L 972 168 L 972 762 L 892 792" />
                    <path d="M 252 232 L 906 232" />
                  </g>
                </svg>

                <span className="mouth-input">
                  <textarea
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value)
                      if (phase !== 'generating') setPhase('idle')
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="在此落笔，写下你的需求…"
                    spellCheck={false}
                    aria-label="输入你的需求"
                  />
                  <button className="gen-btn" onClick={generate} disabled={!input.trim() || phase === 'generating'}>
                    <span>{phase === 'generating' ? '推敲中' : '生成'}</span>
                    <ArrowUpRight size={16} />
                  </button>
                </span>
              </span>
            </span>
          </div>
          </div>

          <div className="stage-caption">
            <span><CornerDownLeft size={13} /> Enter 生成</span>
            <span className="dot">·</span>
            <span>Shift + Enter 换行</span>
            <span className="dot">·</span>
            <span>为 <b style={{ color: current.color }}>{current.name}</b> 定制</span>
          </div>

          {phase === 'generating' && (
            <div className="generating">
              <span className="ink-spinner" />
              正在按 {current.name} 的语言习惯重构提示词…
            </div>
          )}
        </div>

        {phase === 'result' && (
          <div className="result-sheet" ref={resultRef} data-no-ripple style={{ ['--accent' as string]: current.color }}>
            <div className="sheet-head">
              <div>
                <span className="sheet-no">OUTPUT / 01</span>
                <h2>为 {current.name} 优化后的提示词</h2>
              </div>
              <button className={`copy-btn ${copied ? 'done' : ''}`} onClick={copy}>
                {copied ? <><Check size={14} /> 已复制</> : <><Copy size={14} /> 复制</>}
              </button>
            </div>
            <div className="sheet-rule" />
            <pre className="result-body">{result}</pre>
            <div className="sheet-foot">
              <button className="again" onClick={() => { setPhase('idle'); setResult('') }}>
                <RefreshCw size={13} /> 重新落笔
              </button>
              <span>{result.length} 字</span>
            </div>
          </div>
        )}
      </main>

      {history.length > 0 && (
        <footer className="history" data-no-ripple>
          <div className="history-head"><History size={14} /> 历史记录 <span>· 点击回看</span></div>
          <div className="history-list">
            {history.map((h) => (
              <button key={h.id} className="history-item" onClick={() => restore(h)} title={`${getModel(h.model).name} · ${h.input.slice(0, 40)}`}>
                <span className="history-time">{h.time}</span>
                <span className="history-model" style={{ color: getModel(h.model).color }}>{getModel(h.model).name}</span>
              </button>
            ))}
          </div>
        </footer>
      )}
    </div>
  )
}
