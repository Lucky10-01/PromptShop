// 提示词引擎：根据用户的朴素需求 + 所选模型，生成契合该模型语言习惯的专业提示词。
// 规则依据各大模型官方 Prompt 指南与社区公认实践（见调研结论）。

export type ModelId =
  | 'deepseek'
  | 'qwen'
  | 'doubao'
  | 'gemini'
  | 'claudecode'
  | 'grok'
  | 'workbuddy'
  | 'chatgpt'

export interface ModelInfo {
  id: ModelId
  name: string
  short: string
  color: string
  glow: string
  tagline: string
}

export const MODELS: ModelInfo[] = [
  { id: 'deepseek', name: 'DeepSeek', short: 'DS', color: '#4f6bff', glow: 'rgba(79,107,255,.38)', tagline: '极简理性 · 深度推理' },
  { id: 'qwen', name: '通义千问', short: 'Q', color: '#7b5cff', glow: 'rgba(123,92,255,.38)', tagline: '中文优化 · ICIO 框架' },
  { id: 'doubao', name: '豆包', short: '豆', color: '#16b8a6', glow: 'rgba(22,184,166,.38)', tagline: '自然口语 · 首尾强调' },
  { id: 'gemini', name: 'Gemini', short: 'G', color: '#4285f4', glow: 'rgba(66,133,244,.38)', tagline: '目标清晰 · 重点回顾' },
  { id: 'claudecode', name: 'Claude Code', short: 'C', color: '#d97757', glow: 'rgba(217,119,87,.38)', tagline: 'XML 分节 · 先思后答' },
  { id: 'grok', name: 'Grok', short: 'X', color: '#111827', glow: 'rgba(17,24,39,.32)', tagline: '直接机智 · 边界前置' },
  { id: 'workbuddy', name: 'WorkBuddy', short: 'W', color: '#e0457b', glow: 'rgba(224,69,123,.38)', tagline: '任务工单 · 分步执行' },
  { id: 'chatgpt', name: 'ChatGPT', short: 'GPT', color: '#10a37f', glow: 'rgba(16,163,127,.38)', tagline: '角色分隔 · 批判修订' },
]

export function getModel(id: ModelId): ModelInfo {
  return MODELS.find((m) => m.id === id) ?? MODELS[0]
}

type Intent = 'code' | 'writing' | 'analysis' | 'creative' | 'general'

interface IntentProfile {
  label: string
  role: string
  domain: string
  audience: string
  tone: string
  length: string
}

const PROFILES: Record<Intent, IntentProfile> = {
  code: {
    label: '代码实现与技术方案',
    role: '资深软件工程师',
    domain: '软件工程与架构设计',
    audience: '开发协作团队',
    tone: '严谨、克制、可执行',
    length: '300–600 字',
  },
  writing: {
    label: '内容创作与文案写作',
    role: '资深内容策划',
    domain: '内容创作与品牌表达',
    audience: '目标读者',
    tone: '自然、清晰、有画面感',
    length: '400–800 字',
  },
  analysis: {
    label: '分析与决策支持',
    role: '资深策略分析师',
    domain: '数据分析与商业决策',
    audience: '决策者与业务团队',
    tone: '客观、结构化、有依据',
    length: '500–900 字',
  },
  creative: {
    label: '创意构思与视觉设计',
    role: '创意总监',
    domain: '创意策划与视觉设计',
    audience: '项目协作团队',
    tone: '灵动、有想象力但落地',
    length: '300–600 字',
  },
  general: {
    label: '通用任务执行',
    role: '领域专家',
    domain: '通用知识工作',
    audience: '需求方',
    tone: '专业、清晰、友好',
    length: '400–700 字',
  },
}

function detectIntent(text: string): Intent {
  // 技术/代码信号优先，避免"写一个脚本"里的"写"误判为写作
  if (/python|java|javascript|typescript|爬虫|脚本|代码|编程|函数|bug|调试|接口|重构|前端|后端|算法|数据库|部署|组件|api|css|html|sql/i.test(text)) return 'code'
  if (/文案|文章|稿|故事|小说|标题|朋友圈|公众号|润色|翻译|邮件|写作|撰写/.test(text)) return 'writing'
  if (/分析|报告|数据|对比|方案|研究|总结|评估|调研|趋势|复盘/.test(text)) return 'analysis'
  if (/图|画|设计|海报|插画|视觉|logo|创意|灵感|风格|配色/i.test(text)) return 'creative'
  if (/写|生成|创作/.test(text)) return 'writing'
  return 'general'
}

function profileFor(text: string): IntentProfile {
  const p = PROFILES[detectIntent(text)]
  const m = text.match(/(\d{2,4})\s*(字|词|行|段)/)
  return m ? { ...p, length: `${m[1]} ${m[2]}左右` } : p
}

/** 生成针对特定模型优化的专业提示词 */
export function generatePrompt(raw: string, model: ModelId): string {
  const req = raw.trim().replace(/\s+/g, ' ').trim()
  const p = profileFor(req)

  switch (model) {
    case 'deepseek':
      return `【目标】\n${req}\n\n【已知信息】\n- 任务类型：${p.label}\n- 交付语言：简体中文\n- 受众：${p.audience}\n\n【执行准则】\n1. 只基于确定信息作答，不臆造事实；信息不足时直接说明缺口。\n2. 先给结论再给依据，推理紧凑，剔除铺垫与客套。\n3. 存在多种路径时，列出至多 3 个方案并给出首选理由。\n4. 关键约束在开头与结尾各强调一次，全文用 Markdown 分节。\n\n【输出格式】\n## 结论（一句话）\n## 依据（分点）\n## 风险与不确定项\n## 最终答案（明确、可直接复用）\n\n【自检】\n输出前核对：是否覆盖目标？是否存在逻辑跳跃？格式是否完整？`

    case 'qwen':
      return `#角色#\n你是${p.role}，在${p.domain}领域有十年经验，面向${p.audience}沟通。\n\n#任务#\n${req}\n\n#上下文#\n- 背景：用户希望得到可直接使用的${p.label}成果\n- 输入材料：见下方引号内文本\n- 期望产出：结构清晰、可执行的中文交付物\n\n#约束#\n- 不得编造数据或来源；信息不足时先提出 1–3 个澄清问题\n- 语气${p.tone}，不输出与任务无关的寒暄\n- 遵守各项约束，不重复、不冲突\n\n#输出#\n用 Markdown 分节输出：\n1. 摘要（≤3 行）\n2. 主体（分点，含小标题）\n3. 结论与建议（可执行）\n4. 待确认事项（如有）\n\n材料：\n"""\n${req}\n"""`

    case 'doubao':
      return `角色：你是一位耐心、表达自然的${p.role}，擅长把复杂的事情讲清楚。\n任务：${req}\n\n输出要求：\n1. 用简洁连贯的中文，先说结论再展开；\n2. 采用「要点 + 说明」的列表结构，控制在 ${p.length}；\n3. 关键信息放在开头和结尾各强调一次；\n4. 涉及名称或标题时用双引号标注；\n5. 结尾给出一句可以直接使用的行动建议。\n\n禁止：\n- 不要空泛的形容词和口号式表达\n- 不要用指代不明确的对象\n- 不要解释你自己的思考过程\n\n（请记住三条重点：简洁、先结论后展开、首尾各强调一次。）`

    case 'gemini':
      return `目标：${req}\n\n背景与情境：\n- 任务类型：${p.label}\n- 交付语言：简体中文\n- 受众：${p.audience}\n\n执行步骤：\n1. 提炼任务的核心目标与隐含要求\n2. 围绕目标组织信息，必要时明确列出假设\n3. 产出结果并逐条对照目标检查\n\n限制：\n- 仅使用给定信息与可靠常识，不臆测\n- 不输出与目标无关的内容\n- 长度控制在 ${p.length}\n\n语气：${p.tone}\n\n回复格式：Markdown，包含「目标复述 / 执行过程 / 最终结果 / 校验清单」四节。\n\n重点回顾：\n请务必先复述目标再开始执行；最终结果用表格或分点呈现；结尾用一句话复述以上限制。`

    case 'claudecode':
      return `<role>\n你是${p.role}，一位严谨的专家，擅长${p.label}。\n</role>\n\n<task>\n${req}\n</task>\n\n<context>\n材料置于 source 标签内，请仅依据材料与必要常识作答。\n<source>\n${req}\n</source>\n</context>\n\n<constraints>\n- 优先给出正向、可执行的方案与指令\n- 引用材料中的原文作为依据，再给出判断\n- 不臆造事实，不确定处明确标注\n- 步骤保持最小且无歧义\n</constraints>\n\n<instructions>\n先进行 thinking：分析目标、拆解方案、列出关键风险；\n随后在 output 中给出最终答案，结构为：摘要 / 方案 / 依据 / 下一步。\n</instructions>\n\n若任务复杂请拆为多轮：第一轮只分析与列问题，不改动内容；第二轮再给出完整方案。`

    case 'grok':
      return `你是${p.role}，一位以${p.tone}风格著称的顾问。\n\n任务：${req}\n\n回应风格：\n- 直接、具体，可以带一点机智，但不牺牲准确性\n- 中立客观，明确区分事实与观点\n\n执行要求：\n1. 分 3 步说明你的思路与结论\n2. 涉及实时信息时限定时间范围并注明来源\n3. 对比类任务请给出 1 个具体例子与明确结论\n\n边界：\n- 若涉及高风险领域或超出能力范围，直接回复「超出能力范围」，不要猜测\n- 拒绝模糊表述与无依据推断\n\n（上述边界在开头与结尾同样生效。）\n\n输出格式：Markdown，含标题、三步说明与结论，长度 ${p.length}。`

    case 'workbuddy':
      return `角色：你是${p.role}，一位擅长${p.label}的执行型助手。\n\n任务：${req}\n\n上下文：\n- 资料：用户将在对话中提供，请直接使用，不要要求重复粘贴\n- 环境：中文工作环境，产物以文档或表格形式交付\n\n约束：\n- 一次只推进一件事，小步快跑，先给计划再执行\n- 禁止臆造数据，关键结论需标注依据\n- 信息不足时先提问确认\n\n输出格式：\n1. 【执行计划】分步清单，标注优先级\n2. 【执行结果】Markdown 分节或表格，可直接复制使用\n3. 【复核清单】3–5 条自检项\n\n请从上到下依次完成，不需要开场白。`

    case 'chatgpt':
      return `你是一位${p.role}，风格${p.tone}。请完成以下任务。\n\n### 任务\n${req}\n\n### 参考文本\n"""\n${req}\n"""\n\n### 执行方式\n1. 先给出初稿\n2. 列出最重要的 3 个问题，并对初稿逐条修订\n3. 输出最终定稿\n\n### 输出格式\n- 语言：简体中文\n- 结构：标题 + 分节正文 + 结论\n- 长度：${p.length}\n\n### 示例（仅供格式参考）\n## 标题\n- 要点一：说明\n- 要点二：说明\n## 结论\n（一句话可执行结论）\n\n请严格遵循上述结构与分隔符，不要遗漏任何一节。`
  }
}
