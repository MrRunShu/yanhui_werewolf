# 盐灰狼人杀 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一款单人暗黑悬疑风文字冒险游戏，玩家扮演新来的外人，通过对话挖掘 NPC 关系与秘密，在标准狼人杀规则下找出狼人阵营。

**Architecture:** Next.js 15 App Router 全栈，纯 TypeScript 游戏引擎处理状态机和规则，Claude API（通过 Next.js API Route 代理）驱动 NPC 对话和狼人决策，本地 JSON 文件存档。

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, @anthropic-ai/sdk, Jest (engine unit tests)

---

## File Map

```
app/
  page.tsx                    # 游戏主界面（三栏布局 + 状态管理）
  layout.tsx                  # 全局布局
  globals.css                 # Tailwind 基础样式
  api/
    game/route.ts             # GET 读取状态 / POST 开局·存档·推进阶段
    action/route.ts           # POST 处理玩家行动
    llm/route.ts              # POST Claude API 代理

engine/
  GameState.ts                # 所有 TypeScript 类型定义
  CharacterSystem.ts          # 角色池抽取、关系图、狼人分配
  WerewolfRules.ts            # 投票、淘汰、胜负判定
  PhaseManager.ts             # 日夜阶段状态机
  TimelineRecorder.ts         # GameEvent 分发到各桶

llm/
  DialogueAgent.ts            # 白天 NPC 对话生成
  NpcBehavior.ts              # 夜晚狼人决策

scenarios/
  school/
    scenario.json             # 场景描述
    characters.json           # 10+ 角色池定义

components/
  TimelinePanel.tsx           # 左侧时间线
  DialoguePanel.tsx           # 中间对话区 + 输入框
  ClueBoard.tsx               # 右侧线索板
  StartScreen.tsx             # 开局界面
  GameOverScreen.tsx          # 胜负结算

data/saves/                   # 存档目录（运行时创建）

__tests__/
  CharacterSystem.test.ts
  WerewolfRules.test.ts
  PhaseManager.test.ts
  TimelineRecorder.test.ts
```

---

## Task 1: 项目脚手架

**Files:**
- Create: `package.json`, `tsconfig.json`, `tailwind.config.ts`, `.env.local.example`

- [ ] **Step 1: 初始化 Next.js 项目**

```bash
cd "D:/projects/盐灰狼人杀"
npx create-next-app@latest . --typescript --tailwind --app --no-src-dir --no-import-alias --eslint
```

Expected: 项目文件生成完毕，`package.json` 存在。

- [ ] **Step 2: 安装 Anthropic SDK 和测试依赖**

```bash
npm install @anthropic-ai/sdk
npm install -D jest @types/jest ts-jest
```

- [ ] **Step 3: 配置 Jest**

创建 `jest.config.ts`：

```typescript
import type { Config } from 'jest'

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
}

export default config
```

在 `package.json` 的 `scripts` 里加：

```json
"test": "jest",
"test:watch": "jest --watch"
```

- [ ] **Step 4: 创建 .env.local.example**

```bash
cat > .env.local.example << 'EOF'
ANTHROPIC_API_KEY=sk-ant-your-key-here
EOF
cp .env.local.example .env.local
```

- [ ] **Step 5: 创建必要目录**

```bash
mkdir -p engine llm scenarios/school components __tests__ data/saves docs/superpowers/plans
```

- [ ] **Step 6: 验证项目启动**

```bash
npm run dev
```

Expected: `http://localhost:3000` 可访问，显示 Next.js 默认页面。

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: initialize Next.js project with TypeScript, Tailwind, Jest"
```

---

## Task 2: 核心 TypeScript 类型定义

**Files:**
- Create: `engine/GameState.ts`

- [ ] **Step 1: 写类型文件**

创建 `engine/GameState.ts`：

```typescript
export type GameEvent = {
  type: string
  actor?: string
  target?: string
  day: number
  phase: 'day' | 'night'
  desc: string
  meta?: Record<string, unknown>
}

export type Clue = {
  id: string
  title: string
  desc: string
  discoveredAt: { day: number; phase: 'day' | 'night' }
}

export type AbilityDef = {
  name: string
  desc: string
}

export type RelationshipDef = {
  type: string
  affinity: number  // 0-100
}

export type CharacterDef = {
  id: string
  name: string
  gender: 'male' | 'female'
  role: string
  personality: string[]
  ability: AbilityDef
  secrets: string[]
  relationships: Record<string, RelationshipDef>
}

export type CharacterInstance = CharacterDef & {
  werewolf: boolean
  alive: boolean
  perspective: GameEvent[]
  discoveredSecrets: string[]  // 玩家已挖掘出的秘密 id（用 secret 内容做 key）
}

export type GameState = {
  id: string
  scenario: 'school'
  phase: 'day' | 'night'
  day: number
  players: CharacterInstance[]
  protagonist: {
    knownFacts: string[]
  }
  events: GameEvent[]
  timeline: {
    public: GameEvent[]
    hidden: GameEvent[]
  }
  clues: Clue[]
  votes: Record<string, string>  // voterId -> targetId
  alive: string[]                // character ids
  result: 'ongoing' | 'villagers_win' | 'werewolves_win'
}
```

- [ ] **Step 2: 验证类型编译无误**

```bash
npx tsc --noEmit
```

Expected: 无错误输出。

- [ ] **Step 3: Commit**

```bash
git add engine/GameState.ts
git commit -m "feat: add core TypeScript type definitions"
```

---

## Task 3: 学校场景 JSON 数据

**Files:**
- Create: `scenarios/school/scenario.json`
- Create: `scenarios/school/characters.json`

- [ ] **Step 1: 创建场景描述文件**

创建 `scenarios/school/scenario.json`：

```json
{
  "id": "school",
  "name": "盐城第一高中",
  "desc": "一所普通的高中，高二三班。最近班里发生了一系列奇怪的事件，同学们人心惶惶。你是刚刚转来的新同学，对这里的一切都感到陌生。",
  "protagonist": {
    "name": "你",
    "intro": "你是一个刚刚转学来的新同学。没有人认识你，你也不了解这里的任何人。但正因如此，你能以旁观者的视角观察一切。"
  },
  "scenes": {
    "classroom": "高二三班教室，课桌椅整齐排列，黑板上还留着昨天的板书。",
    "corridor": "走廊，荧光灯忽明忽暗，拐角处总有说不清的阴影。",
    "library": "学校图书室，书架高大密集，偶尔能听见翻书声。",
    "rooftop": "天台，铁丝网围着，能俯瞰整个校园。",
    "canteen": "食堂，午饭时间喧嚣，晚上空荡荡的令人不安。"
  },
  "werewolfRoles": ["狼人", "狼人"],
  "villagerRoles": ["预言家", "女巫", "猎人", "村民", "村民", "村民"]
}
```

- [ ] **Step 2: 创建角色池文件（10 个角色）**

创建 `scenarios/school/characters.json`：

```json
[
  {
    "id": "lin_xiao_hong",
    "name": "林小红",
    "gender": "female",
    "role": "文艺委员",
    "personality": ["内敛", "敏感", "保护欲强"],
    "ability": { "name": "聆听", "desc": "每天白天可以偷听一段他人的私下对话，结果写入暗线" },
    "secrets": ["暗恋班长已经两年", "昨晚曾独自去过图书室"],
    "relationships": {
      "zhang_wei": { "type": "暗恋", "affinity": 85 },
      "wang_fang": { "type": "闺蜜", "affinity": 70 },
      "chen_qiang": { "type": "普通同学", "affinity": 30 }
    }
  },
  {
    "id": "zhang_wei",
    "name": "张伟",
    "gender": "male",
    "role": "班长",
    "personality": ["强势", "有组织力", "善于伪装"],
    "ability": { "name": "号召", "desc": "投票阶段可以发表演讲，影响1名中立角色的投票倾向" },
    "secrets": ["知道上次考试有人作弊", "与校外社会人员有联系"],
    "relationships": {
      "lin_xiao_hong": { "type": "有好感但未表白", "affinity": 55 },
      "chen_qiang": { "type": "兄弟", "affinity": 80 }
    }
  },
  {
    "id": "wang_fang",
    "name": "王芳",
    "gender": "female",
    "role": "学习委员",
    "personality": ["理性", "谨慎", "不轻信他人"],
    "ability": { "name": "观察", "desc": "每天可以精准记录一名角色当天的行动轨迹" },
    "secrets": ["家里发生过变故，性格因此大变", "怀疑有人在监视她"],
    "relationships": {
      "lin_xiao_hong": { "type": "闺蜜", "affinity": 72 },
      "zhang_wei": { "type": "尊重但保持距离", "affinity": 40 }
    }
  },
  {
    "id": "chen_qiang",
    "name": "陈强",
    "gender": "male",
    "role": "体育委员",
    "personality": ["直爽", "冲动", "忠义"],
    "ability": { "name": "震慑", "desc": "可以阻止一名角色当晚使用能力（不影响狼人杀人）" },
    "secrets": ["为保护朋友曾撒过大谎", "暗中调查过一件事"],
    "relationships": {
      "zhang_wei": { "type": "兄弟", "affinity": 88 },
      "liu_mei": { "type": "青梅竹马", "affinity": 65 }
    }
  },
  {
    "id": "liu_mei",
    "name": "刘梅",
    "gender": "female",
    "role": "生活委员",
    "personality": ["温柔", "善解人意", "容易动摇"],
    "ability": { "name": "安抚", "desc": "可以让一名角色当天情绪稳定，使其更愿意透露信息" },
    "secrets": ["见过一些不该见的事情", "晚上经常失眠在走廊游荡"],
    "relationships": {
      "chen_qiang": { "type": "青梅竹马", "affinity": 68 },
      "zhao_jun": { "type": "有心结但表面和平", "affinity": 25 }
    }
  },
  {
    "id": "zhao_jun",
    "name": "赵军",
    "gender": "male",
    "role": "纪律委员",
    "personality": ["冷漠", "多疑", "观察力强"],
    "ability": { "name": "直觉", "desc": "每天可以感知一名角色是否对自己撒谎（非100%准确）" },
    "secrets": ["曾经被人陷害", "对某人有深深的怀恨"],
    "relationships": {
      "liu_mei": { "type": "旧怨", "affinity": 20 },
      "wang_fang": { "type": "相互欣赏", "affinity": 58 }
    }
  },
  {
    "id": "sun_li",
    "name": "孙莉",
    "gender": "female",
    "role": "宣传委员",
    "personality": ["活泼", "消息灵通", "口风不严"],
    "ability": { "name": "传言", "desc": "可以在角色间散布一条消息（可真可假），影响其他NPC的perspective" },
    "secrets": ["掌握了一个惊人的秘密但不敢说出口", "和某个老师关系异常亲密"],
    "relationships": {
      "lin_xiao_hong": { "type": "普通朋友", "affinity": 45 },
      "zhang_wei": { "type": "暗中对立", "affinity": 18 }
    }
  },
  {
    "id": "li_hao",
    "name": "李浩",
    "gender": "male",
    "role": "卫生委员",
    "personality": ["懦弱", "墙头草", "但有良知"],
    "ability": { "name": "隐匿", "desc": "某一夜可以完全隐藏自己的行动，不被任何人察觉" },
    "secrets": ["目击过一件事但不敢作证", "欠了某人一个大人情"],
    "relationships": {
      "sun_li": { "type": "单恋", "affinity": 72 },
      "zhao_jun": { "type": "惧怕", "affinity": 15 }
    }
  },
  {
    "id": "he_yu",
    "name": "何宇",
    "gender": "male",
    "role": "图书管理员（兼）",
    "personality": ["沉默寡言", "博学", "难以捉摸"],
    "ability": { "name": "存档", "desc": "可以记录并在之后的一轮中披露某个角色某时刻的位置" },
    "secrets": ["长时间独处图书室，目睹过很多事", "有一段不愿提及的过去"],
    "relationships": {
      "wang_fang": { "type": "惺惺相惜", "affinity": 60 },
      "zhang_wei": { "type": "厌恶", "affinity": 10 }
    }
  },
  {
    "id": "xia_xue",
    "name": "夏雪",
    "gender": "female",
    "role": "班级心理委员",
    "personality": ["敏锐", "共情能力强", "有时过于直白"],
    "ability": { "name": "共情", "desc": "可以感知一名角色当前最强烈的情绪（恐惧/愧疚/愤怒/平静）" },
    "secrets": ["曾经有过心理咨询经历", "对某人的行为模式有不寻常的判断"],
    "relationships": {
      "liu_mei": { "type": "互相支持", "affinity": 75 },
      "he_yu": { "type": "好奇与警惕并存", "affinity": 38 }
    }
  }
]
```

- [ ] **Step 3: Commit**

```bash
git add scenarios/
git commit -m "feat: add school scenario data with 10 characters"
```

---

## Task 4: CharacterSystem

**Files:**
- Create: `engine/CharacterSystem.ts`
- Create: `__tests__/CharacterSystem.test.ts`

- [ ] **Step 1: 写失败测试**

创建 `__tests__/CharacterSystem.test.ts`：

```typescript
import { CharacterSystem } from '../engine/CharacterSystem'
import characters from '../scenarios/school/characters.json'
import { CharacterDef } from '../engine/GameState'

const pool = characters as CharacterDef[]

describe('CharacterSystem', () => {
  describe('drawCharacters', () => {
    it('draws the requested number of characters', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      expect(drawn).toHaveLength(6)
    })

    it('does not draw duplicate characters', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 8)
      const ids = drawn.map(c => c.id)
      expect(new Set(ids).size).toBe(8)
    })

    it('throws if requesting more than pool size', () => {
      expect(() => CharacterSystem.drawCharacters(pool, 999)).toThrow()
    })
  })

  describe('assignRoles', () => {
    it('assigns exactly the specified number of werewolves', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      const wolves = assigned.filter(c => c.werewolf)
      expect(wolves).toHaveLength(2)
    })

    it('assigns all characters as alive initially', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      expect(assigned.every(c => c.alive)).toBe(true)
    })

    it('initializes perspective and discoveredSecrets as empty arrays', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 6)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      expect(assigned.every(c => c.perspective.length === 0)).toBe(true)
      expect(assigned.every(c => c.discoveredSecrets.length === 0)).toBe(true)
    })
  })

  describe('getRelationship', () => {
    it('returns relationship if it exists', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 10)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      const rel = CharacterSystem.getRelationship(assigned, 'lin_xiao_hong', 'zhang_wei')
      expect(rel).toBeDefined()
      expect(rel?.type).toBe('暗恋')
    })

    it('returns null if relationship does not exist', () => {
      const drawn = CharacterSystem.drawCharacters(pool, 10)
      const assigned = CharacterSystem.assignRoles(drawn, 2)
      const rel = CharacterSystem.getRelationship(assigned, 'lin_xiao_hong', 'he_yu')
      expect(rel).toBeNull()
    })
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test -- CharacterSystem
```

Expected: FAIL — `Cannot find module '../engine/CharacterSystem'`

- [ ] **Step 3: 实现 CharacterSystem**

创建 `engine/CharacterSystem.ts`：

```typescript
import { CharacterDef, CharacterInstance, RelationshipDef } from './GameState'

export const CharacterSystem = {
  drawCharacters(pool: CharacterDef[], count: number): CharacterDef[] {
    if (count > pool.length) {
      throw new Error(`Cannot draw ${count} characters from pool of ${pool.length}`)
    }
    const shuffled = [...pool].sort(() => Math.random() - 0.5)
    return shuffled.slice(0, count)
  },

  assignRoles(characters: CharacterDef[], werewolfCount: number): CharacterInstance[] {
    const indices = Array.from({ length: characters.length }, (_, i) => i)
      .sort(() => Math.random() - 0.5)
    const werewolfIndices = new Set(indices.slice(0, werewolfCount))

    return characters.map((char, i) => ({
      ...char,
      werewolf: werewolfIndices.has(i),
      alive: true,
      perspective: [],
      discoveredSecrets: [],
    }))
  },

  getRelationship(
    players: CharacterInstance[],
    fromId: string,
    toId: string
  ): RelationshipDef | null {
    const from = players.find(p => p.id === fromId)
    if (!from) return null
    return from.relationships[toId] ?? null
  },
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test -- CharacterSystem
```

Expected: PASS — 全部 6 个测试通过。

- [ ] **Step 5: Commit**

```bash
git add engine/CharacterSystem.ts __tests__/CharacterSystem.test.ts
git commit -m "feat: add CharacterSystem with draw and role assignment"
```

---

## Task 5: WerewolfRules

**Files:**
- Create: `engine/WerewolfRules.ts`
- Create: `__tests__/WerewolfRules.test.ts`

- [ ] **Step 1: 写失败测试**

创建 `__tests__/WerewolfRules.test.ts`：

```typescript
import { WerewolfRules } from '../engine/WerewolfRules'
import { CharacterInstance } from '../engine/GameState'

function makePlayer(id: string, werewolf: boolean, alive = true): CharacterInstance {
  return {
    id, name: id, gender: 'male', role: '村民', werewolf, alive,
    personality: [], ability: { name: '', desc: '' },
    secrets: [], relationships: {}, perspective: [], discoveredSecrets: [],
  }
}

describe('WerewolfRules', () => {
  describe('checkResult', () => {
    it('returns villagers_win when no werewolves remain', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', false),
        makePlayer('c', true, false),
      ]
      expect(WerewolfRules.checkResult(players)).toBe('villagers_win')
    })

    it('returns werewolves_win when werewolves >= villagers', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', true), // 1v1
      ]
      expect(WerewolfRules.checkResult(players)).toBe('werewolves_win')
    })

    it('returns werewolves_win when werewolves outnumber villagers', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', true), makePlayer('c', true),
      ]
      expect(WerewolfRules.checkResult(players)).toBe('werewolves_win')
    })

    it('returns ongoing when villagers outnumber werewolves', () => {
      const players = [
        makePlayer('a', false), makePlayer('b', false), makePlayer('c', true),
      ]
      expect(WerewolfRules.checkResult(players)).toBe('ongoing')
    })
  })

  describe('tallyVotes', () => {
    it('returns the id with the most votes', () => {
      const votes = { a: 'c', b: 'c', c: 'a' }
      expect(WerewolfRules.tallyVotes(votes)).toBe('c')
    })

    it('returns null on a tie', () => {
      const votes = { a: 'b', b: 'a' }
      expect(WerewolfRules.tallyVotes(votes)).toBeNull()
    })

    it('returns null when votes is empty', () => {
      expect(WerewolfRules.tallyVotes({})).toBeNull()
    })
  })

  describe('eliminatePlayer', () => {
    it('sets alive to false for the target', () => {
      const players = [makePlayer('a', false), makePlayer('b', true)]
      const result = WerewolfRules.eliminatePlayer(players, 'b')
      expect(result.find(p => p.id === 'b')?.alive).toBe(false)
    })

    it('removes target from alive list', () => {
      const alive = ['a', 'b', 'c']
      const players = alive.map(id => makePlayer(id, false))
      const result = WerewolfRules.eliminatePlayer(players, 'b')
      expect(result.find(p => p.id === 'b')?.alive).toBe(false)
    })
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test -- WerewolfRules
```

Expected: FAIL — `Cannot find module '../engine/WerewolfRules'`

- [ ] **Step 3: 实现 WerewolfRules**

创建 `engine/WerewolfRules.ts`：

```typescript
import { CharacterInstance } from './GameState'

export const WerewolfRules = {
  checkResult(players: CharacterInstance[]): 'ongoing' | 'villagers_win' | 'werewolves_win' {
    const alive = players.filter(p => p.alive)
    const wolves = alive.filter(p => p.werewolf).length
    const villagers = alive.filter(p => !p.werewolf).length

    if (wolves === 0) return 'villagers_win'
    if (wolves >= villagers) return 'werewolves_win'
    return 'ongoing'
  },

  tallyVotes(votes: Record<string, string>): string | null {
    const tally: Record<string, number> = {}
    for (const target of Object.values(votes)) {
      tally[target] = (tally[target] ?? 0) + 1
    }

    const entries = Object.entries(tally)
    if (entries.length === 0) return null

    entries.sort((a, b) => b[1] - a[1])
    if (entries.length > 1 && entries[0][1] === entries[1][1]) return null
    return entries[0][0]
  },

  eliminatePlayer(players: CharacterInstance[], targetId: string): CharacterInstance[] {
    return players.map(p => p.id === targetId ? { ...p, alive: false } : p)
  },
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test -- WerewolfRules
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add engine/WerewolfRules.ts __tests__/WerewolfRules.test.ts
git commit -m "feat: add WerewolfRules with vote tallying and result checking"
```

---

## Task 6: TimelineRecorder

**Files:**
- Create: `engine/TimelineRecorder.ts`
- Create: `__tests__/TimelineRecorder.test.ts`

- [ ] **Step 1: 写失败测试**

创建 `__tests__/TimelineRecorder.test.ts`：

```typescript
import { TimelineRecorder } from '../engine/TimelineRecorder'
import { GameState, GameEvent } from '../engine/GameState'

function makeEvent(type: string, actor?: string, target?: string): GameEvent {
  return { type, actor, target, day: 1, phase: 'day', desc: `test ${type}` }
}

function makeMinimalState(): GameState {
  return {
    id: 'test', scenario: 'school', phase: 'day', day: 1,
    players: [], protagonist: { knownFacts: [] },
    events: [], timeline: { public: [], hidden: [] },
    clues: [], votes: {}, alive: [], result: 'ongoing',
  }
}

describe('TimelineRecorder', () => {
  describe('recordPublic', () => {
    it('adds event to timeline.public and events', () => {
      const state = makeMinimalState()
      const event = makeEvent('dialogue', 'protagonist', 'lin_xiao_hong')
      const next = TimelineRecorder.recordPublic(state, event)
      expect(next.timeline.public).toHaveLength(1)
      expect(next.events).toHaveLength(1)
      expect(next.timeline.hidden).toHaveLength(0)
    })
  })

  describe('recordHidden', () => {
    it('adds event to timeline.hidden only', () => {
      const state = makeMinimalState()
      const event = makeEvent('werewolf_plan', 'zhang_wei')
      const next = TimelineRecorder.recordHidden(state, event)
      expect(next.timeline.hidden).toHaveLength(1)
      expect(next.timeline.public).toHaveLength(0)
      expect(next.events).toHaveLength(0)
    })
  })

  describe('recordToCharacterPerspective', () => {
    it('adds event to the target character perspective', () => {
      const state = makeMinimalState()
      state.players = [{
        id: 'lin_xiao_hong', name: '林小红', gender: 'female', role: '文艺委员',
        personality: [], ability: { name: '', desc: '' }, secrets: [],
        relationships: {}, werewolf: false, alive: true,
        perspective: [], discoveredSecrets: [],
      }]
      const event = makeEvent('observed', undefined, 'lin_xiao_hong')
      const next = TimelineRecorder.recordToCharacterPerspective(state, event, 'lin_xiao_hong')
      expect(next.players[0].perspective).toHaveLength(1)
    })

    it('does not modify other characters', () => {
      const state = makeMinimalState()
      state.players = [
        {
          id: 'a', name: 'A', gender: 'male', role: '', personality: [],
          ability: { name: '', desc: '' }, secrets: [], relationships: {},
          werewolf: false, alive: true, perspective: [], discoveredSecrets: [],
        },
        {
          id: 'b', name: 'B', gender: 'male', role: '', personality: [],
          ability: { name: '', desc: '' }, secrets: [], relationships: {},
          werewolf: false, alive: true, perspective: [], discoveredSecrets: [],
        },
      ]
      const event = makeEvent('observed', undefined, 'a')
      const next = TimelineRecorder.recordToCharacterPerspective(state, event, 'a')
      expect(next.players[1].perspective).toHaveLength(0)
    })
  })

  describe('recordSystemEvent', () => {
    it('adds to events only (not timeline)', () => {
      const state = makeMinimalState()
      const event = makeEvent('death', undefined, 'zhang_wei')
      const next = TimelineRecorder.recordSystemEvent(state, event)
      expect(next.events).toHaveLength(1)
      expect(next.timeline.public).toHaveLength(0)
      expect(next.timeline.hidden).toHaveLength(0)
    })
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test -- TimelineRecorder
```

Expected: FAIL

- [ ] **Step 3: 实现 TimelineRecorder**

创建 `engine/TimelineRecorder.ts`：

```typescript
import { GameState, GameEvent } from './GameState'

export const TimelineRecorder = {
  recordPublic(state: GameState, event: GameEvent): GameState {
    return {
      ...state,
      events: [...state.events, event],
      timeline: {
        ...state.timeline,
        public: [...state.timeline.public, event],
      },
    }
  },

  recordHidden(state: GameState, event: GameEvent): GameState {
    return {
      ...state,
      timeline: {
        ...state.timeline,
        hidden: [...state.timeline.hidden, event],
      },
    }
  },

  recordToCharacterPerspective(
    state: GameState,
    event: GameEvent,
    characterId: string
  ): GameState {
    return {
      ...state,
      players: state.players.map(p =>
        p.id === characterId
          ? { ...p, perspective: [...p.perspective, event] }
          : p
      ),
    }
  },

  recordSystemEvent(state: GameState, event: GameEvent): GameState {
    return {
      ...state,
      events: [...state.events, event],
    }
  },
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test -- TimelineRecorder
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add engine/TimelineRecorder.ts __tests__/TimelineRecorder.test.ts
git commit -m "feat: add TimelineRecorder for event dispatch to all buckets"
```

---

## Task 7: PhaseManager

**Files:**
- Create: `engine/PhaseManager.ts`
- Create: `__tests__/PhaseManager.test.ts`

- [ ] **Step 1: 写失败测试**

创建 `__tests__/PhaseManager.test.ts`：

```typescript
import { PhaseManager } from '../engine/PhaseManager'
import { GameState } from '../engine/GameState'

function makeState(phase: 'day' | 'night', day: number): GameState {
  return {
    id: 'test', scenario: 'school', phase, day,
    players: [], protagonist: { knownFacts: [] },
    events: [], timeline: { public: [], hidden: [] },
    clues: [], votes: {}, alive: [], result: 'ongoing',
  }
}

describe('PhaseManager', () => {
  describe('advancePhase', () => {
    it('transitions day -> night on same day', () => {
      const state = makeState('day', 1)
      const next = PhaseManager.advancePhase(state)
      expect(next.phase).toBe('night')
      expect(next.day).toBe(1)
    })

    it('transitions night -> day and increments day counter', () => {
      const state = makeState('night', 1)
      const next = PhaseManager.advancePhase(state)
      expect(next.phase).toBe('day')
      expect(next.day).toBe(2)
    })

    it('resets votes on phase transition', () => {
      const state = { ...makeState('day', 1), votes: { a: 'b', c: 'b' } }
      const next = PhaseManager.advancePhase(state)
      expect(next.votes).toEqual({})
    })
  })

  describe('createInitialState', () => {
    it('creates state at day 1, day phase', () => {
      const state = PhaseManager.createInitialState('test-id')
      expect(state.day).toBe(1)
      expect(state.phase).toBe('day')
      expect(state.result).toBe('ongoing')
    })
  })
})
```

- [ ] **Step 2: 运行测试确认失败**

```bash
npm test -- PhaseManager
```

Expected: FAIL

- [ ] **Step 3: 实现 PhaseManager**

创建 `engine/PhaseManager.ts`：

```typescript
import { GameState } from './GameState'

export const PhaseManager = {
  advancePhase(state: GameState): GameState {
    if (state.phase === 'day') {
      return { ...state, phase: 'night', votes: {} }
    }
    return { ...state, phase: 'day', day: state.day + 1, votes: {} }
  },

  createInitialState(id: string): GameState {
    return {
      id,
      scenario: 'school',
      phase: 'day',
      day: 1,
      players: [],
      protagonist: { knownFacts: [] },
      events: [],
      timeline: { public: [], hidden: [] },
      clues: [],
      votes: {},
      alive: [],
      result: 'ongoing',
    }
  },
}
```

- [ ] **Step 4: 运行测试确认通过**

```bash
npm test -- PhaseManager
```

Expected: PASS

- [ ] **Step 5: 运行所有测试**

```bash
npm test
```

Expected: 全部通过。

- [ ] **Step 6: Commit**

```bash
git add engine/PhaseManager.ts __tests__/PhaseManager.test.ts
git commit -m "feat: add PhaseManager for day/night state machine"
```

---

## Task 8: LLM API 代理路由

**Files:**
- Create: `app/api/llm/route.ts`

- [ ] **Step 1: 确认 .env.local 有 API Key**

```bash
grep ANTHROPIC_API_KEY .env.local
```

Expected: 输出 `ANTHROPIC_API_KEY=sk-ant-...`（若没有则先填入）

- [ ] **Step 2: 实现 API 代理路由**

创建 `app/api/llm/route.ts`：

```typescript
import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { systemPrompt, userMessage, maxTokens = 300 } = body as {
      systemPrompt: string
      userMessage: string
      maxTokens?: number
    }

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    })

    const text = message.content[0].type === 'text' ? message.content[0].text : ''
    return NextResponse.json({ text })
  } catch (err) {
    console.error('[LLM route error]', err)
    return NextResponse.json({ error: 'LLM call failed' }, { status: 500 })
  }
}
```

- [ ] **Step 3: 手动测试路由**

启动开发服务器（`npm run dev`），然后在另一个终端：

```bash
curl -X POST http://localhost:3000/api/llm \
  -H "Content-Type: application/json" \
  -d '{"systemPrompt":"你是一个高中生，性格内敛。","userMessage":"你好"}'
```

Expected: 返回 `{"text":"..."}` 形式的 JSON。

- [ ] **Step 4: Commit**

```bash
git add app/api/llm/route.ts
git commit -m "feat: add Claude API proxy route"
```

---

## Task 9: DialogueAgent

**Files:**
- Create: `llm/DialogueAgent.ts`

- [ ] **Step 1: 实现 DialogueAgent**

创建 `llm/DialogueAgent.ts`：

```typescript
import Anthropic from '@anthropic-ai/sdk'
import { CharacterInstance, GameState } from '../engine/GameState'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

type DialogueResult = {
  npcReply: string
  affinityDelta: number     // -10 ~ +10，根据对话结果调整好感度
  discoveredSecret?: string // 若玩家挖出了秘密，填写 secret 内容
}

export async function callDialogueAgent(
  npc: CharacterInstance,
  playerMessage: string,
  state: GameState
): Promise<DialogueResult> {
  const relationship = npc.relationships['protagonist'] ??
    { type: '陌生人', affinity: 30 }

  const systemPrompt = `
你正在扮演游戏角色「${npc.name}」，${npc.role}。
性格特点：${npc.personality.join('、')}。
你与玩家（新转来的同学）的关系：${relationship.type}，好感度约${relationship.affinity}/100。
你是${npc.werewolf ? '狼人阵营，绝不能主动暴露身份，可以撒谎或转移话题' : '好人阵营，可以透露信息但要符合你的性格和戒备程度'}。
你目前所知道的事情：
${npc.perspective.map(e => `- ${e.desc}`).join('\n') || '（暂时没有特别的信息）'}
当前是第${state.day}天${state.phase === 'day' ? '白天' : '夜晚'}。

请用以下JSON格式回应（不要加任何其他文字）：
{
  "reply": "你的对话内容，不超过3句话，符合性格",
  "affinityDelta": 0,
  "revealedSecret": null
}
其中 affinityDelta 是对话后好感度变化（-10到10的整数），revealedSecret 是若这次对话中你透露了秘密则填写秘密内容（字符串），否则填null。
`.trim()

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 400,
    system: systemPrompt,
    messages: [{ role: 'user', content: playerMessage }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''

  try {
    const parsed = JSON.parse(text) as {
      reply: string
      affinityDelta: number
      revealedSecret: string | null
    }
    return {
      npcReply: parsed.reply,
      affinityDelta: parsed.affinityDelta ?? 0,
      discoveredSecret: parsed.revealedSecret ?? undefined,
    }
  } catch {
    return { npcReply: text, affinityDelta: 0 }
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add llm/DialogueAgent.ts
git commit -m "feat: add DialogueAgent for NPC dialogue generation"
```

---

## Task 10: NpcBehavior（夜晚狼人决策）

**Files:**
- Create: `llm/NpcBehavior.ts`

- [ ] **Step 1: 实现 NpcBehavior**

创建 `llm/NpcBehavior.ts`：

```typescript
import Anthropic from '@anthropic-ai/sdk'
import { CharacterInstance, GameState } from '../engine/GameState'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function decideWerewolfTarget(
  wolves: CharacterInstance[],
  state: GameState
): Promise<string> {
  const aliveVillagers = state.players.filter(p => p.alive && !p.werewolf)
  if (aliveVillagers.length === 0) return state.alive[0]

  const hiddenEvents = state.timeline.hidden
    .slice(-10)
    .map(e => `- ${e.desc}`)
    .join('\n')

  const systemPrompt = `
你是狼人阵营的一员。现在是第${state.day}夜，你们需要决定今晚要杀掉谁。
你们狼人团队：${wolves.map(w => w.name).join('、')}。
存活的好人玩家：${aliveVillagers.map(v => `${v.name}（${v.role}）`).join('、')}。
最近的暗线事件：
${hiddenEvents || '（暂无）'}

请用以下JSON格式回应（不要加其他文字）：
{"targetId": "角色id", "reason": "决策理由"}

可选的targetId有：${aliveVillagers.map(v => `"${v.id}"`).join(', ')}
`.trim()

  try {
    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 200,
      system: systemPrompt,
      messages: [{ role: 'user', content: '你们决定今晚杀谁？' }],
    })
    const text = message.content[0].type === 'text' ? message.content[0].text : ''
    const parsed = JSON.parse(text) as { targetId: string }
    if (aliveVillagers.some(v => v.id === parsed.targetId)) {
      return parsed.targetId
    }
  } catch { /* fallthrough to random */ }

  return aliveVillagers[Math.floor(Math.random() * aliveVillagers.length)].id
}
```

- [ ] **Step 2: Commit**

```bash
git add llm/NpcBehavior.ts
git commit -m "feat: add NpcBehavior for werewolf night decision"
```

---

## Task 11: Game API 路由

**Files:**
- Create: `app/api/game/route.ts`

- [ ] **Step 1: 实现 game 路由**

创建 `app/api/game/route.ts`：

```typescript
import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { GameState, CharacterDef } from '../../../engine/GameState'
import { CharacterSystem } from '../../../engine/CharacterSystem'
import { PhaseManager } from '../../../engine/PhaseManager'
import { WerewolfRules } from '../../../engine/WerewolfRules'
import { TimelineRecorder } from '../../../engine/TimelineRecorder'
import { decideWerewolfTarget } from '../../../llm/NpcBehavior'

const SAVES_DIR = path.join(process.cwd(), 'data', 'saves')

async function readState(id: string): Promise<GameState | null> {
  try {
    const raw = await fs.readFile(path.join(SAVES_DIR, `${id}.json`), 'utf-8')
    return JSON.parse(raw) as GameState
  } catch {
    return null
  }
}

async function writeState(state: GameState): Promise<void> {
  await fs.mkdir(SAVES_DIR, { recursive: true })
  await fs.writeFile(
    path.join(SAVES_DIR, `${state.id}.json`),
    JSON.stringify(state, null, 2)
  )
}

// GET /api/game?id=xxx
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'missing id' }, { status: 400 })

  const state = await readState(id)
  if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })
  return NextResponse.json(state)
}

// POST /api/game  body: { action: 'start', playerCount?: number }
//                       { action: 'advance_phase', id: string }
//                       { action: 'vote', id: string, voterId: string, targetId: string }
export async function POST(request: Request) {
  const body = await request.json() as {
    action: string; id?: string; playerCount?: number
    voterId?: string; targetId?: string
  }

  if (body.action === 'start') {
    const charPool = (await import('../../../scenarios/school/characters.json')).default as CharacterDef[]
    const count = body.playerCount ?? 8
    const drawn = CharacterSystem.drawCharacters(charPool, count)
    const players = CharacterSystem.assignRoles(drawn, 2)
    const id = `game-${Date.now()}`
    let state = PhaseManager.createInitialState(id)
    state = {
      ...state,
      players,
      alive: players.map(p => p.id),
    }
    // 所有角色获得开场 perspective 事件
    for (const player of players) {
      const event = {
        type: 'game_start', day: 1, phase: 'day' as const,
        desc: `游戏开始了。一个新同学转来了班里。`,
      }
      state = TimelineRecorder.recordToCharacterPerspective(state, event, player.id)
    }
    await writeState(state)
    return NextResponse.json(state)
  }

  if (body.action === 'advance_phase' && body.id) {
    let state = await readState(body.id)
    if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })

    // 夜晚结算
    if (state.phase === 'night') {
      const wolves = state.players.filter(p => p.alive && p.werewolf)
      if (wolves.length > 0) {
        const targetId = await decideWerewolfTarget(wolves, state)
        const target = state.players.find(p => p.id === targetId)
        if (target) {
          const deathEvent = {
            type: 'death', target: targetId, day: state.day, phase: 'night' as const,
            desc: `${target.name}在今夜遇难。`,
          }
          state = TimelineRecorder.recordPublic(state, deathEvent)
          state = { ...state, players: WerewolfRules.eliminatePlayer(state.players, targetId) }
          state = { ...state, alive: state.alive.filter(id => id !== targetId) }
          // 所有存活角色获得 perspective 更新
          for (const p of state.players.filter(pl => pl.alive)) {
            state = TimelineRecorder.recordToCharacterPerspective(state, deathEvent, p.id)
          }
        }
      }
      state = { ...state, result: WerewolfRules.checkResult(state.players) }
    }

    state = PhaseManager.advancePhase(state)
    const phaseEvent = {
      type: 'phase_change', day: state.day, phase: state.phase,
      desc: `进入第${state.day}天${state.phase === 'day' ? '白天' : '夜晚'}。`,
    }
    state = TimelineRecorder.recordSystemEvent(state, phaseEvent)
    await writeState(state)
    return NextResponse.json(state)
  }

  if (body.action === 'vote' && body.id && body.voterId && body.targetId) {
    let state = await readState(body.id)
    if (!state) return NextResponse.json({ error: 'not found' }, { status: 404 })
    state = { ...state, votes: { ...state.votes, [body.voterId]: body.targetId } }
    await writeState(state)
    return NextResponse.json(state)
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 })
}
```

- [ ] **Step 2: 手动测试开局**

```bash
# 确保 dev server 在运行
curl -X POST http://localhost:3000/api/game \
  -H "Content-Type: application/json" \
  -d '{"action":"start","playerCount":6}'
```

Expected: 返回完整 `GameState` JSON，`players` 有 6 个角色，`phase: "day"`，`day: 1`。

- [ ] **Step 3: Commit**

```bash
git add app/api/game/route.ts
git commit -m "feat: add game API route for start, advance phase, vote"
```

---

## Task 12: Action API 路由

**Files:**
- Create: `app/api/action/route.ts`

- [ ] **Step 1: 实现 action 路由**

创建 `app/api/action/route.ts`：

```typescript
import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { GameState, Clue } from '../../../engine/GameState'
import { TimelineRecorder } from '../../../engine/TimelineRecorder'
import { callDialogueAgent } from '../../../llm/DialogueAgent'

const SAVES_DIR = path.join(process.cwd(), 'data', 'saves')

async function readState(id: string): Promise<GameState | null> {
  try {
    const raw = await fs.readFile(path.join(SAVES_DIR, `${id}.json`), 'utf-8')
    return JSON.parse(raw) as GameState
  } catch { return null }
}

async function writeState(state: GameState): Promise<void> {
  await fs.mkdir(SAVES_DIR, { recursive: true })
  await fs.writeFile(
    path.join(SAVES_DIR, `${state.id}.json`),
    JSON.stringify(state, null, 2)
  )
}

function parseActionType(input: string): { type: string; targetName?: string } {
  const lower = input.toLowerCase()
  if (lower.includes('查看') && lower.includes('关系')) return { type: 'inspect_relation' }
  if (lower.includes('检查') || lower.includes('调查')) return { type: 'investigate' }
  if (lower.includes('给') || lower.includes('出示')) return { type: 'use_item' }
  return { type: 'dialogue' }
}

// POST /api/action  body: { gameId: string, input: string, targetId?: string }
export async function POST(request: Request) {
  const body = await request.json() as {
    gameId: string; input: string; targetId?: string
  }

  let state = await readState(body.gameId)
  if (!state) return NextResponse.json({ error: 'game not found' }, { status: 404 })
  if (state.result !== 'ongoing') {
    return NextResponse.json({ error: 'game already ended' }, { status: 400 })
  }

  const { type } = parseActionType(body.input)
  const targetId = body.targetId
  const target = targetId ? state.players.find(p => p.id === targetId) : null

  // 记录玩家行动到明线
  const actionEvent = {
    type, actor: 'protagonist', target: targetId,
    day: state.day, phase: state.phase,
    desc: `你：${body.input}`,
  }
  state = TimelineRecorder.recordPublic(state, actionEvent)

  // 若有目标角色，生成 NPC 对话
  let npcReply = ''
  if (type === 'dialogue' && target && target.alive) {
    const result = await callDialogueAgent(target, body.input, state)
    npcReply = result.npcReply

    // 更新好感度
    const updatedRelationship = {
      type: target.relationships['protagonist']?.type ?? '陌生人',
      affinity: Math.min(100, Math.max(0,
        (target.relationships['protagonist']?.affinity ?? 30) + result.affinityDelta
      )),
    }
    state = {
      ...state,
      players: state.players.map(p =>
        p.id === target.id
          ? { ...p, relationships: { ...p.relationships, protagonist: updatedRelationship } }
          : p
      ),
    }

    // 若挖出了秘密，加到线索板
    if (result.discoveredSecret) {
      const newClue: Clue = {
        id: `clue-${Date.now()}`,
        title: `${target.name}的秘密`,
        desc: result.discoveredSecret,
        discoveredAt: { day: state.day, phase: state.phase },
      }
      state = { ...state, clues: [...state.clues, newClue] }
      state = {
        ...state,
        players: state.players.map(p =>
          p.id === target.id
            ? { ...p, discoveredSecrets: [...p.discoveredSecrets, result.discoveredSecret!] }
            : p
        ),
      }
    }

    // NPC 回应也写入明线
    const replyEvent = {
      type: 'dialogue', actor: target.id, target: 'protagonist',
      day: state.day, phase: state.phase,
      desc: `${target.name}：${npcReply}`,
    }
    state = TimelineRecorder.recordPublic(state, replyEvent)
    // NPC 自己的 perspective 也记录这次对话
    state = TimelineRecorder.recordToCharacterPerspective(state, replyEvent, target.id)
  }

  await writeState(state)
  return NextResponse.json({ state, npcReply })
}
```

- [ ] **Step 2: 手动测试对话**

```bash
# 用上一步 start 返回的 game id 替换 GAME_ID，以及实际的角色 id
curl -X POST http://localhost:3000/api/action \
  -H "Content-Type: application/json" \
  -d '{"gameId":"GAME_ID","input":"你昨晚去哪里了？","targetId":"lin_xiao_hong"}'
```

Expected: 返回包含 `npcReply`（林小红的回应）和更新后 `state` 的 JSON。

- [ ] **Step 3: Commit**

```bash
git add app/api/action/route.ts
git commit -m "feat: add action API route with dialogue handling and clue discovery"
```

---

## Task 13: 三栏游戏主界面骨架

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/layout.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: 更新全局样式**

替换 `app/globals.css`：

```css
@import "tailwindcss";

:root {
  --bg-primary: #0d0d1a;
  --bg-secondary: #0a0a14;
  --bg-card: #111827;
  --border: #1f2937;
  --accent: #7c3aed;
  --accent-light: #a78bfa;
  --text-primary: #d1d5db;
  --text-secondary: #9ca3af;
  --text-muted: #6b7280;
  --danger: #dc2626;
  --danger-light: #f87171;
}

* {
  box-sizing: border-box;
}

body {
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: 'Segoe UI', system-ui, sans-serif;
  margin: 0;
  overflow: hidden;
  height: 100vh;
}

::-webkit-scrollbar {
  width: 4px;
}
::-webkit-scrollbar-track {
  background: var(--bg-secondary);
}
::-webkit-scrollbar-thumb {
  background: var(--accent);
  border-radius: 2px;
}
```

- [ ] **Step 2: 更新 layout.tsx**

替换 `app/layout.tsx`：

```typescript
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '盐灰狼人杀',
  description: '暗黑悬疑文字冒险游戏',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh">
      <body>{children}</body>
    </html>
  )
}
```

- [ ] **Step 3: 实现主页面骨架**

替换 `app/page.tsx`：

```typescript
'use client'
import { useState } from 'react'
import { GameState } from '../engine/GameState'
import StartScreen from '../components/StartScreen'
import TimelinePanel from '../components/TimelinePanel'
import DialoguePanel from '../components/DialoguePanel'
import ClueBoard from '../components/ClueBoard'
import GameOverScreen from '../components/GameOverScreen'

export default function GamePage() {
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null)

  async function handleStart(playerCount: number) {
    const res = await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'start', playerCount }),
    })
    const state = await res.json() as GameState
    setGameState(state)
  }

  async function handleAction(input: string) {
    if (!gameState) return
    const res = await fetch('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameId: gameState.id, input, targetId: selectedTargetId }),
    })
    const { state } = await res.json() as { state: GameState; npcReply: string }
    setGameState(state)
  }

  async function handleAdvancePhase() {
    if (!gameState) return
    const res = await fetch('/api/game', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'advance_phase', id: gameState.id }),
    })
    const state = await res.json() as GameState
    setGameState(state)
  }

  if (!gameState) return <StartScreen onStart={handleStart} />
  if (gameState.result !== 'ongoing') {
    return <GameOverScreen result={gameState.result} onRestart={() => setGameState(null)} />
  }

  return (
    <div style={{ display: 'flex', height: '100vh', gap: 0 }}>
      <TimelinePanel events={gameState.timeline.public} day={gameState.day} phase={gameState.phase} />
      <DialoguePanel
        gameState={gameState}
        selectedTargetId={selectedTargetId}
        onSelectTarget={setSelectedTargetId}
        onAction={handleAction}
        onAdvancePhase={handleAdvancePhase}
      />
      <ClueBoard clues={gameState.clues} />
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add app/page.tsx app/layout.tsx app/globals.css
git commit -m "feat: add three-column game page skeleton"
```

---

## Task 14: TimelinePanel 组件

**Files:**
- Create: `components/TimelinePanel.tsx`

- [ ] **Step 1: 实现 TimelinePanel**

创建 `components/TimelinePanel.tsx`：

```typescript
import { GameEvent } from '../engine/GameState'

type Props = {
  events: GameEvent[]
  day: number
  phase: 'day' | 'night'
}

function dotColor(event: GameEvent): string {
  if (event.actor === 'protagonist') return '#7c3aed'
  if (event.type === 'death') return '#dc2626'
  return '#374151'
}

export default function TimelinePanel({ events, day, phase }: Props) {
  const groupedByDay: Record<number, GameEvent[]> = {}
  for (const e of events) {
    if (!groupedByDay[e.day]) groupedByDay[e.day] = []
    groupedByDay[e.day].push(e)
  }

  return (
    <div style={{
      width: 220, minWidth: 220,
      background: '#0a0a14',
      borderRight: '1px solid #1f2937',
      display: 'flex', flexDirection: 'column',
      height: '100vh',
    }}>
      <div style={{
        padding: '10px 12px',
        borderBottom: '1px solid #1f2937',
        color: '#7c3aed', fontSize: 10,
        textTransform: 'uppercase', letterSpacing: 1,
        fontFamily: 'monospace',
      }}>
        📋 时间记录
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {Object.entries(groupedByDay).map(([d, dayEvents]) => (
          <div key={d}>
            <div style={{
              fontSize: 9, color: '#a78bfa',
              textTransform: 'uppercase', letterSpacing: 0.8,
              paddingBottom: 4, borderBottom: '1px solid #1f2937',
              marginBottom: 6,
            }}>
              第{d}天
            </div>
            {dayEvents.map((event, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'flex-start', marginBottom: 6 }}>
                <div style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: dotColor(event),
                  marginTop: 4, flexShrink: 0,
                  border: event.actor !== 'protagonist' && event.type !== 'death' ? '1px solid #6b7280' : 'none',
                }} />
                <div style={{ fontSize: 9, lineHeight: 1.6, color: '#9ca3af' }}>
                  {event.actor === 'protagonist'
                    ? <span style={{ color: '#c4b5fd' }}>{event.desc}</span>
                    : event.type === 'death'
                    ? <span style={{ color: '#f87171' }}>{event.desc}</span>
                    : <span style={{ color: '#6b7280' }}>{event.desc}</span>
                  }
                </div>
              </div>
            ))}
          </div>
        ))}
        {/* 当前时间指示 */}
        <div style={{ fontSize: 9, color: '#a78bfa', marginTop: 4 }}>
          ← 第{day}天{phase === 'day' ? '白天' : '夜晚'}
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add components/TimelinePanel.tsx
git commit -m "feat: add TimelinePanel component"
```

---

## Task 15: DialoguePanel 组件

**Files:**
- Create: `components/DialoguePanel.tsx`

- [ ] **Step 1: 实现 DialoguePanel**

创建 `components/DialoguePanel.tsx`：

```typescript
'use client'
import { useState, useRef, useEffect } from 'react'
import { GameState, GameEvent } from '../engine/GameState'

type Props = {
  gameState: GameState
  selectedTargetId: string | null
  onSelectTarget: (id: string | null) => void
  onAction: (input: string) => Promise<void>
  onAdvancePhase: () => Promise<void>
}

export default function DialoguePanel({
  gameState, selectedTargetId, onSelectTarget, onAction, onAdvancePhase
}: Props) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [gameState.timeline.public.length])

  const recentEvents = gameState.timeline.public.slice(-30)
  const selectedTarget = selectedTargetId
    ? gameState.players.find(p => p.id === selectedTargetId)
    : null

  async function handleSend() {
    if (!input.trim() || loading) return
    const msg = input.trim()
    setInput('')
    setLoading(true)
    await onAction(msg)
    setLoading(false)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Header */}
      <div style={{
        padding: '8px 16px', borderBottom: '1px solid #1f2937',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: '#0a0a14',
      }}>
        <span style={{ color: '#a78bfa', fontSize: 11, fontFamily: 'monospace' }}>
          🏫 {gameState.phase === 'day' ? '白天' : '🌙 夜晚'} · 第{gameState.day}天
        </span>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ color: '#6b7280', fontSize: 10 }}>
            存活 {gameState.alive.length}/{gameState.players.length}
          </span>
          <button
            onClick={onAdvancePhase}
            style={{
              background: '#1f1035', border: '1px solid #7c3aed',
              color: '#a78bfa', borderRadius: 4, padding: '4px 10px',
              fontSize: 10, cursor: 'pointer',
            }}
          >
            推进阶段 →
          </button>
        </div>
      </div>

      {/* Character selector strip */}
      <div style={{
        padding: '8px 12px', borderBottom: '1px solid #1f2937',
        display: 'flex', gap: 6, overflowX: 'auto',
        background: '#0a0a14',
      }}>
        <button
          onClick={() => onSelectTarget(null)}
          style={{
            background: selectedTargetId === null ? '#1f1035' : 'transparent',
            border: selectedTargetId === null ? '1px solid #7c3aed' : '1px solid #374151',
            color: selectedTargetId === null ? '#a78bfa' : '#6b7280',
            borderRadius: 12, padding: '3px 10px', fontSize: 9, cursor: 'pointer', whiteSpace: 'nowrap',
          }}
        >
          自由探索
        </button>
        {gameState.players.map(p => (
          <button
            key={p.id}
            onClick={() => onSelectTarget(p.id)}
            disabled={!p.alive}
            style={{
              background: selectedTargetId === p.id ? '#1f1035' : 'transparent',
              border: selectedTargetId === p.id ? '1px solid #7c3aed'
                : p.alive ? '1px solid #374151' : '1px solid #1f2937',
              color: !p.alive ? '#374151'
                : selectedTargetId === p.id ? '#a78bfa' : '#9ca3af',
              borderRadius: 12, padding: '3px 10px', fontSize: 9,
              cursor: p.alive ? 'pointer' : 'default', whiteSpace: 'nowrap',
            }}
          >
            {p.name}{!p.alive ? ' 💀' : ''}
          </button>
        ))}
      </div>

      {/* Dialogue body */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {selectedTarget && (
          <div style={{
            background: '#111827', border: '1px solid #7c3aed',
            borderRadius: 8, padding: 12, display: 'flex', gap: 12,
          }}>
            <div style={{ fontSize: 24 }}>
              {selectedTarget.gender === 'female' ? '👧' : '👦'}
            </div>
            <div>
              <div style={{ color: '#c4b5fd', fontSize: 13, fontWeight: 600 }}>{selectedTarget.name}</div>
              <div style={{ color: '#6b7280', fontSize: 10 }}>{selectedTarget.role}</div>
              <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                <span style={{ color: '#9ca3af', fontSize: 9 }}>
                  好感度 {selectedTarget.relationships['protagonist']?.affinity ?? 30}/100
                </span>
                <span style={{ color: '#6b7280', fontSize: 9 }}>
                  {selectedTarget.personality.join(' · ')}
                </span>
              </div>
            </div>
          </div>
        )}
        {recentEvents.map((event, i) => (
          <div key={i}>
            {event.type === 'phase_change' || event.type === 'game_start' ? (
              <div style={{
                textAlign: 'center', color: '#7c3aed', fontSize: 10,
                padding: '4px 0', borderTop: '1px solid #1f2937', borderBottom: '1px solid #1f2937',
              }}>
                {event.desc}
              </div>
            ) : event.actor === 'protagonist' ? (
              <div style={{ color: '#60a5fa', fontSize: 11, lineHeight: 1.7 }}>
                <span style={{ fontWeight: 600, marginRight: 4 }}>你：</span>
                {event.desc.replace('你：', '')}
              </div>
            ) : event.type === 'death' ? (
              <div style={{
                background: '#1a0808', border: '1px solid #dc2626',
                borderRadius: 4, padding: '8px 12px',
                color: '#f87171', fontSize: 11, lineHeight: 1.7,
              }}>
                ⚠ {event.desc}
              </div>
            ) : (
              <div style={{ fontSize: 11, lineHeight: 1.8, color: '#d1d5db' }}>
                {event.type === 'dialogue' && event.actor !== 'protagonist' ? (
                  <>
                    <span style={{ color: '#c4b5fd', fontWeight: 600, marginRight: 4 }}>
                      {gameState.players.find(p => p.id === event.actor)?.name ?? event.actor}：
                    </span>
                    {event.desc.split('：').slice(1).join('：')}
                  </>
                ) : (
                  <span style={{ color: '#9ca3af', fontStyle: 'italic' }}>{event.desc}</span>
                )}
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div style={{ color: '#6b7280', fontSize: 11, fontStyle: 'italic' }}>
            正在回应…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div style={{
        padding: '10px 16px', borderTop: '1px solid #1f2937',
        background: '#0a0a14', display: 'flex', gap: 8,
      }}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={selectedTarget ? `对${selectedTarget.name}说或做什么…` : '输入你的行动…'}
          disabled={loading}
          style={{
            flex: 1, background: '#111827', border: '1px solid #374151',
            borderRadius: 4, padding: '8px 12px', color: '#d1d5db',
            fontSize: 11, outline: 'none',
          }}
        />
        <button
          onClick={handleSend}
          disabled={loading || !input.trim()}
          style={{
            background: '#7c3aed', border: 'none', borderRadius: 4,
            padding: '8px 16px', color: '#fff', fontSize: 11,
            cursor: loading || !input.trim() ? 'default' : 'pointer',
            opacity: loading || !input.trim() ? 0.5 : 1,
          }}
        >
          发送
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add components/DialoguePanel.tsx
git commit -m "feat: add DialoguePanel with character selector and input"
```

---

## Task 16: ClueBoard + StartScreen + GameOverScreen

**Files:**
- Create: `components/ClueBoard.tsx`
- Create: `components/StartScreen.tsx`
- Create: `components/GameOverScreen.tsx`

- [ ] **Step 1: 实现 ClueBoard**

创建 `components/ClueBoard.tsx`：

```typescript
import { Clue } from '../engine/GameState'

type Props = { clues: Clue[] }

export default function ClueBoard({ clues }: Props) {
  return (
    <div style={{
      width: 200, minWidth: 200,
      background: '#0a0a14',
      borderLeft: '1px solid #1f2937',
      display: 'flex', flexDirection: 'column',
      height: '100vh',
    }}>
      <div style={{
        padding: '10px 12px', borderBottom: '1px solid #1f2937',
        color: '#7c3aed', fontSize: 10,
        textTransform: 'uppercase', letterSpacing: 1, fontFamily: 'monospace',
      }}>
        🔍 线索板
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {clues.length === 0 && (
          <div style={{ color: '#374151', fontSize: 10, textAlign: 'center', marginTop: 20 }}>
            尚未发现线索
          </div>
        )}
        {clues.map(clue => (
          <div key={clue.id} style={{
            background: '#111827', border: '1px solid #374151',
            borderRadius: 4, padding: '8px 10px',
          }}>
            <div style={{ color: '#fbbf24', fontSize: 10, fontWeight: 600, marginBottom: 4 }}>
              {clue.title}
            </div>
            <div style={{ color: '#9ca3af', fontSize: 9, lineHeight: 1.5 }}>
              {clue.desc}
            </div>
            <div style={{ color: '#4b5563', fontSize: 8, marginTop: 4 }}>
              第{clue.discoveredAt.day}天{clue.discoveredAt.phase === 'day' ? '白天' : '夜晚'}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: 实现 StartScreen**

创建 `components/StartScreen.tsx`：

```typescript
'use client'
import { useState } from 'react'

type Props = { onStart: (playerCount: number) => void }

export default function StartScreen({ onStart }: Props) {
  const [playerCount, setPlayerCount] = useState(8)

  return (
    <div style={{
      height: '100vh', background: '#0d0d1a',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 24,
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ color: '#7c3aed', fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', marginBottom: 8 }}>
          暗黑悬疑文字冒险
        </div>
        <h1 style={{ color: '#d1d5db', fontSize: 36, margin: 0, fontWeight: 700 }}>
          盐灰狼人杀
        </h1>
        <p style={{ color: '#6b7280', fontSize: 13, marginTop: 12 }}>
          你是刚转来的新同学。班里有人不是你以为的样子。
        </p>
      </div>

      <div style={{
        background: '#111827', border: '1px solid #1f2937',
        borderRadius: 8, padding: '24px 32px', display: 'flex',
        flexDirection: 'column', gap: 16, minWidth: 280,
      }}>
        <div>
          <label style={{ color: '#9ca3af', fontSize: 11, display: 'block', marginBottom: 6 }}>
            场景角色数量（含狼人 2 名）
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            {[6, 8, 10].map(n => (
              <button
                key={n}
                onClick={() => setPlayerCount(n)}
                style={{
                  flex: 1,
                  background: playerCount === n ? '#1f1035' : 'transparent',
                  border: playerCount === n ? '1px solid #7c3aed' : '1px solid #374151',
                  color: playerCount === n ? '#a78bfa' : '#6b7280',
                  borderRadius: 4, padding: '6px 0', fontSize: 12, cursor: 'pointer',
                }}
              >
                {n} 人
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => onStart(playerCount)}
          style={{
            background: '#7c3aed', border: 'none', borderRadius: 6,
            padding: '12px 0', color: '#fff', fontSize: 14,
            cursor: 'pointer', fontWeight: 600, letterSpacing: 1,
          }}
        >
          开始游戏
        </button>
      </div>
    </div>
  )
}
```

- [ ] **Step 3: 实现 GameOverScreen**

创建 `components/GameOverScreen.tsx`：

```typescript
type Props = {
  result: 'villagers_win' | 'werewolves_win'
  onRestart: () => void
}

export default function GameOverScreen({ result, onRestart }: Props) {
  const isWin = result === 'villagers_win'
  return (
    <div style={{
      height: '100vh', background: '#0d0d1a',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexDirection: 'column', gap: 20,
    }}>
      <div style={{ fontSize: 48 }}>{isWin ? '🎉' : '💀'}</div>
      <h2 style={{
        color: isWin ? '#a78bfa' : '#f87171',
        fontSize: 28, margin: 0,
      }}>
        {isWin ? '好人阵营胜利' : '狼人阵营胜利'}
      </h2>
      <p style={{ color: '#6b7280', fontSize: 13, margin: 0 }}>
        {isWin ? '你成功揭露了所有狼人的身份。' : '狼人的数量已与好人持平，黑暗笼罩了班级。'}
      </p>
      <button
        onClick={onRestart}
        style={{
          background: '#1f1035', border: '1px solid #7c3aed',
          color: '#a78bfa', borderRadius: 6, padding: '10px 24px',
          fontSize: 13, cursor: 'pointer', marginTop: 12,
        }}
      >
        再来一局
      </button>
    </div>
  )
}
```

- [ ] **Step 4: Commit**

```bash
git add components/ClueBoard.tsx components/StartScreen.tsx components/GameOverScreen.tsx
git commit -m "feat: add ClueBoard, StartScreen, GameOverScreen components"
```

---

## Task 17: 完整游戏流程验证

**Files:** 无新文件，端到端测试

- [ ] **Step 1: 启动开发服务器**

```bash
npm run dev
```

Expected: `http://localhost:3000` 显示开始界面。

- [ ] **Step 2: 测试开局流程**

浏览器打开 `http://localhost:3000`，选择 6 人，点击「开始游戏」。

Expected: 进入游戏主界面，三栏布局显示，中间区域显示开场叙事。

- [ ] **Step 3: 测试对话**

点击顶部任意一个存活角色，在输入框输入「你好，我是新来的同学」，按回车。

Expected:
- 左侧时间线追加「你：你好…」和 NPC 回应两条记录
- 中间对话区显示双方对话
- NPC 按性格和好感度作出回应（约 1–3 句）

- [ ] **Step 4: 测试推进阶段**

点击「推进阶段 →」按钮两次（白天→夜晚→白天第 2 天）。

Expected:
- 夜晚结算后，如果狼人行动，会有一名角色死亡
- 死亡事件以红色显示在时间线
- 存活人数减少

- [ ] **Step 5: 测试线索发现**

与一个角色多次对话，尝试询问他们的秘密相关内容（如「你昨晚去哪了？」）。

Expected: 若 NPC 在 LLM 回应中透露了秘密，右侧线索板出现新线索卡片。

- [ ] **Step 6: 运行全部单元测试**

```bash
npm test
```

Expected: 全部 PASS（CharacterSystem、WerewolfRules、PhaseManager、TimelineRecorder）

- [ ] **Step 7: TypeScript 编译检查**

```bash
npx tsc --noEmit
```

Expected: 无错误。

- [ ] **Step 8: 最终 commit**

```bash
git add -A
git commit -m "feat: complete MVP game flow - school scenario, full day/night cycle"
```

---

## 验证清单

| 验证项 | 方式 |
|--------|------|
| 引擎单元测试全通过 | `npm test` |
| TypeScript 无编译错误 | `npx tsc --noEmit` |
| 开局→对话→推进阶段→胜负 完整流程 | 浏览器手动测试 |
| 狼人决策正常（夜晚死人）| 推进阶段后观察时间线 |
| 线索板新增线索 | 多次对话后观察右侧面板 |
| 胜负画面正常触发 | 继续游戏直到一方胜利 |
