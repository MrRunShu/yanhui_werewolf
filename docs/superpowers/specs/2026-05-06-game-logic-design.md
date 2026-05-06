# 盐灰狼人杀 · 游戏逻辑深化设计 v3

**Goal:** 设计完整的游戏逻辑架构，明确 LLM 与规则引擎的边界，使游戏状态完全可控、可预测。

**Architecture:** 五层架构——事件层 → 分析图层 → 目标层 → 意图层 → LLM 表达层。LLM 永远只做表达，不做决策。

**Tech Stack:** Next.js 15, TypeScript, @anthropic-ai/sdk, 本地 JSON 存档

---

## 🔴 核心设计原则：LLM 边界

**规则引擎是游戏状态的唯一真相来源，LLM 只负责表达，不负责决策。**

| 层级 | 负责方 | 职责 |
|------|--------|------|
| 事件层 | 规则引擎 | 所有游戏事实，LLM 不可写入 |
| 分析图层 | 规则引擎 | 每个角色的主观概率估算 + 预期行为追踪 |
| 目标层 | 规则引擎 | 角色目标生成与动态更新 |
| 意图层 | 规则引擎 | 这一轮该角色想达成什么 |
| 表达层 | LLM | 用性格把意图"演"出来，prompt ≤ 200 tokens |

---

## 一、整体架构分层

```
┌─────────────────────────────────────────────────┐
│  Layer 5：LLM 表达层                              │
│  输入：意图 + 已知事实 + 性格关键词（≤200 tokens） │
│  输出：2-3 句自然语言发言                          │
├─────────────────────────────────────────────────┤
│  Layer 4：意图计算层（规则）                       │
│  输入：分析图 + 目标 + 行动指导图 + 当前上下文      │
│  输出：Intent 对象（结构化）                       │
├─────────────────────────────────────────────────┤
│  Layer 3：目标层（规则）                           │
│  输入：关系图 + 角色设定 + 关键事件触发             │
│  输出：CharacterGoals（动态，可中途变化）           │
├─────────────────────────────────────────────────┤
│  Layer 2：分析图层（规则）                         │
│  输入：该角色的 known 事件列表                     │
│  输出：BeliefEntry[] + BehaviorExpectation[]      │
├─────────────────────────────────────────────────┤
│  Layer 1：事件层（规则，核心真相）                  │
│  所有游戏事实以 GameEvent 表示                     │
│  knownBy: string[] 控制哪些角色知道此事件          │
└─────────────────────────────────────────────────┘
```

---

## 二、数据结构

### GameEvent

```typescript
type GameEvent = {
  id: string
  type: 'kill' | 'dialogue' | 'clue_found' | 'wolf_meeting' |
        'ritual' | 'vote' | 'vote_delegate' | 'eliminate' |
        'phase_change' | 'game_start' | 'death_announcement' |
        'key_choice' | 'thinking_log' | 'wolf_dialogue' |
        'background_dialogue'
  actor?: string        // 发起者角色 id（含玩家）
  target?: string       // 目标角色 id
  day: number
  phase: 'day' | 'night'
  desc: string
  knownBy: string[]     // 知道这件事的角色 id 列表（通用，不限狼人/好人）
  meta?: Record<string, unknown>
}
```

**knownBy 说明：**
- 公开事件（死亡公告、投票结果）→ `knownBy` 包含所有存活角色 id
- 私下对话 → `knownBy: [actor, target]`
- 狼人密谋 → `knownBy: [wolf1, wolf2, ...]`
- 目击 → `knownBy: [witnessId]`（仅相关角色）

### CharacterInstance（玩家与 NPC 同一 Class）

```typescript
type CharacterInstance = CharacterDef & {
  werewolf: boolean
  alive: boolean
  known: GameEvent[]             // 该角色知道的所有事件（从 knownBy 过滤）
  discoveredSecrets: string[]
  // perspective 字段废弃，统一用 known 替代
}
```

**玩家（protagonist）使用同一 `CharacterInstance` 类型**，`id: 'protagonist'`，`werewolf: false`。玩家的 `known` 随游戏进展由规则写入，与 NPC 机制一致。

### AnalysisChart

```typescript
type BeliefEntry = {
  characterId: string
  wolfProbability: number        // 0.0 - 1.0（示例值，具体权重待调参）
  suspicionReasons: string[]
  trustLevel: number             // 0.0 - 1.0
}

type BehaviorExpectation = {
  characterId: string
  triggerEventType: string
  expectedIntent: Intent['action']
  triggered: boolean
}

type AnalysisChart = {
  ownerId: string
  beliefs: BeliefEntry[]
  behaviorExpectations: BehaviorExpectation[]
  lastUpdated: { day: number; phase: 'day' | 'night' }
}
```

**wolfProbability 更新规则（示例，待实测调参）：**
```
// 以下均为示例权重，实现时可调整
性格急躁+威望高却异常安静     → +0.20
叙事中途翻转不解释             → +0.15
KeyNPC 应该有反应却沉默        → +0.25
投票方向与关系图/目标不符      → +0.10
主动为高嫌疑人辩护（无目标解释）→ +0.15
```

### GoalSystem

```typescript
type Goal = {
  type: 'survive' | 'faction_win' | 'protect' | 'eliminate'
  targetId?: string
  priority: number               // 1-10
}

type CharacterGoals = {
  ownerId: string
  goals: Goal[]
  history: {
    changedAt: { day: number; phase: 'day' | 'night' }
    trigger: string
    before: Goal[]
    after: Goal[]
  }[]
}
```

**目标动态变化（简化版，示例）：**

| 触发事件 | 变化示例 |
|---------|---------|
| 恋人被杀 | 移除 `protect 恋人`，`faction_win` 优先级升至最高 |
| 发现恋人是狼人 | 新增 `eliminate 恋人`（priority: 9） |
| 队友背叛 | 新增 `eliminate 队友`（priority: 8） |

具体触发条件与权重待深化（P1）。

### Intent

```typescript
type Intent = {
  action: 'accuse' | 'defend' | 'deflect' | 'stay_silent' | 'rally' | 'probe'
  target?: string
  reason?: string
  urgency: 'low' | 'mid' | 'high'
}
```

### GameState（新增字段）

```typescript
type GameState = {
  // ... 现有字段 ...
  actionPoints: number           // 当天剩余行动点，每天重置为 3
  analysisCharts: AnalysisChart[]
  characterGoals: CharacterGoals[]
  voteDelegate?: string          // 当轮玩家委托的 NPC id
  voteRound: number              // 当前投票轮次（0 = 非投票阶段）
  ritualRule: string             // Day 0 建立的全局规则
}
```

---

## 三、新增引擎模块

```
engine/
  AnalysisChartEngine.ts   ← BeliefEntry 更新 + KeyNPC 标记 + 行为异常检测
  GoalSystem.ts            ← 目标生成、动态变化
  IntentEngine.ts          ← 目标 × 分析图 × 行动指导图 → Intent
  VoteMeetingManager.ts    ← 轮次管理、首发言人算法、委托投票、平票
  ActionPointSystem.ts     ← 行动点校验（服务端）
```

**API 层变化：**
- `/api/action`：`ActionPointSystem.deduct()` 校验后执行
- `/api/game`（advance_phase）：调用各引擎 update
- 新增 `/api/vote-meeting`：管理投票会议轮次

现有 `WerewolfRules`、`PhaseManager`、`CharacterSystem`、`TimelineRecorder` 保持不变。

---

## 四、游戏时间线

| 游戏天数 | 日期 |
|---------|------|
| Day 0 | 5月11日（正常社交日，建立仪式规则） |
| Day 1 | 5月12日（主循环开始）|
| Day N | 5月11日 + N天 |

---

## 五、完整游戏流程

### Day 0 · 正常作息

```
1. 开场叙事：转校生到来，介绍班级环境
2. 玩家有 3 行动点，最多与 2 人对话
   └─ 规则计算性格匹配度
   └─ 匹配度高 → NPC 可能透露人际关系信息
   └─ LLM：意图 + 性格 → 对话
3. 夜晚：老师发出仪式指令
   └─ 规则生成仪式内容 → 写入 GameState.ritualRule（全程有效）
   └─ knownBy: 所有角色
   └─ 玩家二选一：执行 or 不执行
   └─ 不执行 → Day 1 黎明 DeathEvent（玩家自身）
4. 所有角色分析图初始化（均匀概率）
5. GoalSystem 为所有角色生成初始目标（含玩家）
```

### Day N（N ≥ 1）· 主循环

#### ② 白天·探索

```
行动点：每天重置为 3，每次对话 -1，关键节点弹出免费

玩家对话：
  └─ ActionPointSystem 校验
  └─ IntentEngine 计算目标 NPC 意图
  └─ LLM：意图 + 性格 → 回应
  └─ DialogueEvent 写入，knownBy: ['protagonist', npcId]
  └─ 双方分析图更新

背后私下对话（纯规则，无 LLM）：
  └─ 规则根据关系图 + 当天事件生成对话摘要
  └─ background_dialogue，knownBy: [npc_a, npc_b]
  └─ 双方分析图更新，玩家不可见

关键节点自动触发（免费）：
  └─ 触发条件：对话次数≥2 且分析图变化超阈值 /
               发现与昨夜死亡相关线索 /
               剩余行动点 = 1
  └─ 弹出思维日志输入框
  └─ 规则解析 → 生成 3-4 个 KeyChoiceEvent
  └─ 玩家选择 → 执行 → 更新状态
```

#### ③ 白天·投票会议（约 3 轮）

**首发言人算法：**
```
规则从所有存活角色中筛选：
  条件 A：在 所有其他角色 分析图中的平均 wolfProbability 最低
           （即被大家认为最可信的人）
  条件 B：personality 包含 '急躁' / '聪明' / '强势' 等主导型特质
  → 满足 A + B 的角色成为首发言人
  → 首发言通常依据行动指导图策略（如"谁想先自证清白"）
```

**每轮流程：**
```
Step 1：首发言人发言 → 触发 DialogueEvent
        knownBy: 所有存活角色（含玩家）
        → 规则更新所有角色分析图

Step 2：规则为每个角色评估本轮意图：
        依据自身分析图 + 目标 → 选择 stay_silent or 发言/指控
        → 标记 KeyNPC（有必要发言的角色）

Step 3：KeyNPC 按顺序发言（LLM：意图 + 性格 → 2句话）
        每条发言写入 DialogueEvent，knownBy: 所有存活角色
        → 规则更新所有其他角色分析图
        → 包含"应发言却沉默"的异常检测

Step 4：玩家选择是否插入发言
        └─ 插入：从系统生成的 2-4 个选项中选择
        └─ 不插入：跳过，视为 stay_silent
        └─ 玩家发言立即更新所有角色分析图（含 NPC 对玩家的看法）

Step 5：本轮结束，进入下一轮（共约 3 轮后进入投票）
```

**投票轮：**
```
Step 1：玩家可选择"委托投票"某角色
        └─ 委托公告写入 DialogueEvent，knownBy: 所有人
Step 2：委托人先投票（可见），玩家观察后再投
Step 3：所有角色各自投票
        └─ 投票目标 = 自身分析图中 wolfProbability 最高者
        └─ protect/eliminate 目标可覆盖
Step 4：规则计票：
        └─ 最高票 → ElimEvent
        └─ 平票 → 追加一轮自辩（仅平票者发言）
        └─ 再平票 → 无人死亡，进入夜晚
Step 5：GoalSystem.checkTriggers()
```

#### ④ 夜晚

```
仪式规则检查：
  └─ ritualRule 持续有效，违反 → DeathEvent（玩家自身）

狼人密谋：
  Step 1：规则为每只狼计算 Intent（最想杀谁）
  Step 2：所有狼 Intent 一致 → 直接确定目标
  Step 3：Intent 分歧 → LLM 生成密谋对话
          输出格式：{ finalTarget: string, dialogue: string[] }
  Step 4：规则验证 finalTarget：
          └─ 必须是存活角色
          └─ 可以是存活的狼队友（若判断队友不稳定，优先铲除）
  Step 5：生成 KillEvent，knownBy: [所有狼人]

注：暂不引入目击者机制。

P2 待定：人类可选择自杀，抵消当夜击杀名额
```

#### ⑤ 黎明

```
1. DeathAnnouncementEvent，knownBy: 所有存活角色
2. 死者的 known 事件快照归档（结局揭示用）
3. AnalysisChartEngine.updateAll()
   └─ 所有存活角色分析图更新
   └─ KeyNPC 行为异常检测（应有反应却沉默）
4. GoalSystem.checkTriggers()
5. LLM：KeyNPC 生成黎明反应（shock / suspicion / relief）
6. 胜负判定：
   └─ 所有狼人死亡 → 好人胜
   └─ 存活狼人数 ≥ 存活好人数 → 狼人胜
   └─ 未结束 → 进入下一天 ②
```

### ⑥ 结局

```
Step 1：展示胜负结果 + 揭示狼人身份
Step 2：玩家可点击任意角色查看完整档案：
  - 真实身份
  - 目标历史（GoalSystem.history）
  - 分析图快照（最终 wolfProbability）
  - 关键发言回放（代表性 DialogueEvent × 3-5 条）
Step 3：玩家副目标达成情况
```

---

## 六、AI 互动三场景

### A：投票会议角色互相回应

```
DialogueEvent 触发
  → AnalysisChartEngine 标记 KeyNPC
    （goals 含 protect/eliminate 相关角色，或 affinity > 60）
  → KeyNPC 追加发言（LLM）
  → 非 KeyNPC 静默
  → 所有角色分析图更新 + 沉默异常检测
```

### B：白天背后私下对话（纯规则，无 LLM）

```
规则根据关系图 + 当天事件生成对话摘要
  → background_dialogue，knownBy: [npc_a, npc_b]
  → 双方分析图更新，玩家不可见
```

### C：夜晚狼人密谋

```
Intent 一致 → 直接确定目标，无 LLM
Intent 分歧 → LLM 密谋对话
  → { finalTarget: string, dialogue: string[] }
  → finalTarget 可以是任意存活角色（含狼队友）
  → knownBy: [所有狼人]
```

---

## 七、行动指导图（P1，待深化）

NPC 意图计算的策略知识库。已完成调研，具体实现待设计。

**已识别的策略模板：**

| 策略 | 目标图映射 | 行为信号 |
|------|-----------|---------|
| 悍跳狼 | eliminate 真预言家（最高优先） | 第一发言高调认领神职 |
| 倒钩狼 | faction_win via 伪装 | 前期过度友好→中期翻脸 |
| 深水狼 | survive > faction_win | 高威望+急躁却异常安静 |
| 冲锋狼 | eliminate 真预言家（配合队友） | 投票方向与关系图不符 |

**对话引导策略：** 自证邀请 / 压力试探 / 投票牵引 / 省略侦测

**待定：** 具体规则内容、触发条件、权重

---

## 八、MVP 实现优先级

**P0（必须）：**
- [ ] `CharacterInstance` 统一 Class（玩家与 NPC 同结构）
- [ ] `GameEvent.knownBy` 替换 `visibility`（通用信息控制）
- [ ] `CharacterInstance.known`：每角色的已知事件列表
- [ ] `ActionPointSystem`：行动点服务端校验
- [ ] `AnalysisChart` 基础数据结构 + wolfProbability 示例更新规则
- [ ] `BehaviorExpectation` + KeyNPC 标记 + 沉默检测
- [ ] `GoalSystem`：初始目标生成 + 简化动态变化（死亡触发）
- [ ] `IntentEngine`：6 种意图计算
- [ ] `VoteMeetingManager`：首发言人算法 + 3 轮结构 + 委托投票 + 平票处理
- [ ] LLM prompt 固定模板（≤200 tokens）
- [ ] 仪式规则持久化（ritualRule）

**P1（重要）：**
- [ ] 行动指导图基础策略库
- [ ] 目标优先级冲突解法
- [ ] 思维日志 → 关键节点选项生成
- [ ] 背后私下对话（纯规则）
- [ ] 结局完整档案
- [ ] wolfProbability 权重调参

**P2（增强）：**
- [ ] 人类自杀抵消击杀机制
- [ ] 仪式规则创意解读
- [ ] 目击者机制
- [ ] 更多性格-行为异常检测规则

---

## 九、待定事项

| 待定项 | 优先级 | 说明 |
|--------|--------|------|
| 目标优先级冲突具体解法 | P1 | 暂定 eliminate > protect > faction_win > survive |
| 行动指导图策略内容深化 | P1 | 已有框架，需细化触发条件和权重 |
| wolfProbability 权重调参 | P1 | 示例权重，需实测后调整 |
| 狼人策略组合识别 | P1 | 悍跳+倒钩协同的识别逻辑 |
| 目标动态变化完整触发条件 | P1 | 当前仅有简化示例 |
| 人类自杀抵消机制 | P2 | 抵消规则的具体判定时机 |
| 仪式规则创意解读 | P2 | 允许非常规执行 |
| 目击者机制 | P2 | 暂不引入 |
| 行为异常检测阈值 | P1 | 沉默多少轮算异常，需测试 |
