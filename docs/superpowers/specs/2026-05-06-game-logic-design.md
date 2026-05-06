# 盐灰狼人杀 · 游戏逻辑深化设计 v2

**Goal:** 设计完整的游戏逻辑架构，明确 LLM 与规则引擎的边界，使游戏状态完全可控、可预测。

**Architecture:** 五层架构——事件层 → 分析图层 → 目标层 → 意图层 → LLM 表达层。LLM 永远只做表达，不做决策。

**Tech Stack:** Next.js 15, TypeScript, @anthropic-ai/sdk, 本地 JSON 存档

---

## 🔴 核心设计原则：LLM 边界（极重要）

**规则引擎是游戏状态的唯一真相来源，LLM 只负责表达，不负责决策。**

| 层级 | 负责方 | 职责 |
|------|--------|------|
| 事件层 | 规则引擎 | 所有游戏事实，LLM 不可写入 |
| 分析图层 | 规则引擎 | 每个角色的主观概率估算 + 预期行为追踪 |
| 目标层 | 规则引擎 | 角色目标生成与动态更新 |
| 意图层 | 规则引擎 | 这一轮该角色想达成什么 |
| 表达层 | LLM | 用性格把意图"演"出来，prompt ≤ 200 tokens |

**LLM 收到的 prompt 固定格式（不随游戏进程膨胀）：**
```
你是[角色名]。性格：[关键词]
你这一轮的意图：[action] —— [具体目标]
你的依据：[来自分析图的事实]
用2句话，按你的性格说出来。不要超出你知道的事实。
```

---

## 一、整体架构分层

```
┌─────────────────────────────────────────────────┐
│  Layer 5：LLM 表达层                              │
│  输入：意图 + 已知事实 + 性格关键词（≤200 tokens） │
│  输出：2-3 句自然语言发言                          │
│  约束：无法发明事实，无法修改游戏状态               │
├─────────────────────────────────────────────────┤
│  Layer 4：意图计算层（规则）                       │
│  输入：分析图 + 目标系统 + 行动指导图 + 当前上下文  │
│  输出：Intent 对象（结构化）                       │
├─────────────────────────────────────────────────┤
│  Layer 3：目标层（规则）                           │
│  输入：关系图 + 角色设定 + 关键事件触发             │
│  输出：CharacterGoals（动态，可中途变化）           │
├─────────────────────────────────────────────────┤
│  Layer 2：分析图层（规则）                         │
│  输入：该角色有权访问的事件列表                     │
│  输出：BeliefEntry[] + BehaviorExpectation[]      │
│  更新：黎明后 + 关键事件发生时 + 玩家发言后（实时） │
├─────────────────────────────────────────────────┤
│  Layer 1：事件层（规则，核心真相）                  │
│  所有游戏事实以 GameEvent 表示                     │
│  visibility 字段控制谁能看到                       │
│  LLM 永远不能写入这一层                            │
└─────────────────────────────────────────────────┘
```

---

## 二、数据结构

### GameEvent（扩展）

```typescript
type GameEvent = {
  id: string
  type: 'kill' | 'dialogue' | 'clue_found' | 'wolf_meeting' |
        'ritual' | 'vote' | 'vote_delegate' | 'eliminate' |
        'phase_change' | 'game_start' | 'death_announcement' |
        'key_choice' | 'thinking_log' | 'wolf_dialogue' |
        'background_dialogue'
  actor?: string
  target?: string
  day: number
  phase: 'day' | 'night'
  desc: string
  visibility: 'public' | 'hidden' | string[]
  meta?: Record<string, unknown>
}
```

**visibility 规则：**
- `'public'` → 所有人可见（死亡公告、投票结果、阶段切换）
- `'hidden'` → 只进暗线（狼人密谋）
- `string[]` → 只有列表内的角色 id 可访问

### GameState（新增字段）

```typescript
type GameState = {
  // ... 现有字段 ...
  actionPoints: number           // 当天剩余行动点，每天重置为 3
  analysisCharts: AnalysisChart[]
  characterGoals: CharacterGoals[]
  voteDelegate?: string          // 当轮玩家委托的 NPC id
  voteRound: number              // 当前投票轮次（0 = 非投票阶段）
  ritualRule: string             // Day 0 建立的全局规则（持续有效）
}
```

### AnalysisChart（每角色的主观世界模型）

```typescript
type BeliefEntry = {
  characterId: string
  wolfProbability: number        // 0.0 - 1.0
  suspicionReasons: string[]
  trustLevel: number             // 0.0 - 1.0
}

type BehaviorExpectation = {
  characterId: string            // 预期应该有反应的角色
  triggerEventType: string       // 触发条件（如 'death_announcement'）
  expectedIntent: Intent['action']
  triggered: boolean             // 是否已经做出了预期反应
}

type AnalysisChart = {
  ownerId: string
  beliefs: BeliefEntry[]
  behaviorExpectations: BehaviorExpectation[]  // KeyNPC 预期行为
  lastUpdated: { day: number; phase: 'day' | 'night' }
}
```

**wolfProbability 更新规则：**
- 性格急躁+威望高，却异常安静 → +0.20（深水狼信号）
- 叙事中途翻转（defend→accuse 同一目标）不解释 → +0.15（倒钩狼信号）
- KeyNPC 应该有反应却沉默 → +0.25（行为异常）
- 投票方向与关系图/目标不符 → +0.10（隐性配合信号）
- 主动为最高嫌疑人辩护（无目标解释） → +0.15
- 性格含"善于伪装" → 所有更新幅度 × 0.5

### Intent（意图对象）

```typescript
type Intent = {
  action: 'accuse' | 'defend' | 'deflect' | 'stay_silent' | 'rally' | 'probe'
  target?: string
  reason?: string
  urgency: 'low' | 'mid' | 'high'
}
```

### GoalSystem（目标系统）

```typescript
type Goal = {
  type: 'survive' | 'faction_win' | 'protect' | 'eliminate'
  targetId?: string
  priority: number               // 1-10
}

type CharacterGoals = {
  ownerId: string
  goals: Goal[]
  history: {                     // 目标变化记录（结局揭示用）
    changedAt: { day: number; phase: 'day' | 'night' }
    trigger: string
    before: Goal[]
    after: Goal[]
  }[]
}
```

**目标动态变化触发条件：**
- 恋人被杀 → 保护目标消失，`faction_win` 升为首位
- 发现恋人是狼人 → 新增 `eliminate` 恋人副目标
- 队友（狼）背叛自己 → 新增 `eliminate` 队友副目标
- 被指控后存活 → `survive` 优先级临时上升

**目标优先级冲突：** 暂定默认顺序 `eliminate > protect > faction_win > survive`。具体冲突解法待定（P1）。

---

## 三、新增引擎模块

```
engine/
  AnalysisChartEngine.ts   ← BeliefEntry 更新 + KeyNPC 标记 + 行为异常检测
  GoalSystem.ts            ← 目标生成、动态变化、优先级排序
  IntentEngine.ts          ← 目标 × 分析图 × 行动指导图 → Intent
  VoteMeetingManager.ts    ← 轮次管理、委托投票、平票处理、计票
  ActionPointSystem.ts     ← 行动点校验（服务端）
```

**API 层变化：**
- `/api/action`：调用 `ActionPointSystem.deduct()` 校验，不足则拒绝
- `/api/game`（advance_phase）：调用 `VoteMeetingManager`、`AnalysisChartEngine.updateAll()`、`GoalSystem.checkTriggers()`
- 新增 `/api/vote-meeting`：管理投票会议轮次推进

现有 `WerewolfRules`、`PhaseManager`、`CharacterSystem`、`TimelineRecorder` 保持不变。

---

## 四、游戏时间线

游戏内时间从 **5月11日（周一）** 起算：

| 游戏天数 | 日期 |
|---------|------|
| Day 0 | 5月11日（正常社交日，建立仪式规则） |
| Day 1 | 5月12日（主循环开始）|
| Day N | 5月11日 + N天 |

---

## 五、完整游戏流程

### Day 0 · 5月11日 · 正常作息

```
1. 开场叙事：转校生到来，介绍班级环境
2. 玩家有 3 行动点，最多与 2 人对话交流
   └─ 规则：计算性格匹配度
   └─ 匹配度高 → NPC 可能透露人际关系信息
   └─ LLM：按意图（建立关系/探底）+ 性格生成对话
3. 夜晚：老师发出仪式指令
   └─ 规则随机生成仪式内容（写入 RitualEvent，visibility:'public'）
   └─ 规则写入 GameState.ritualRule（全程有效）
   └─ 玩家二选一：执行 or 不执行
   └─ 不执行 → Day 1 黎明生成 DeathEvent（玩家自身）
4. 所有 NPC 的分析图初始化（均匀概率，无信息）
5. GoalSystem 为所有 NPC 生成初始目标
```

### Day N（N ≥ 1）· 主循环

#### ② 白天·探索

```
行动点：每天重置为 3，每次对话 -1，关键节点弹出免费

- 玩家自由选择 NPC 对话
  └─ ActionPointSystem 校验（不足则提示）
  └─ 规则：计算该 NPC 当前意图（分析图 + 目标 + 行动指导图）
  └─ LLM：意图 + 性格 → 回应（≤200 token prompt）
  └─ 对话写入 DialogueEvent（visibility: ['player', npcId]）
  └─ 分析图实时更新

- 背后私下对话（纯规则，无 LLM，玩家不可见）
  └─ 规则根据关系图 + 当天事件自动生成对话摘要
  └─ 写入 background_dialogue（visibility: [npc_a, npc_b]）

- 规则持续监测触发条件 → 自动弹出关键节点（免费）
  触发条件举例：
  · 玩家与某人对话次数 ≥ 2 且分析图变化超过阈值
  · 发现与昨夜死亡相关的线索
  · 距离投票会议剩余行动点 = 1
  └─ 弹出：[请写下你目前的思考]（自由文本框）
  └─ 规则解析日志 → 生成 3-4 个选项（KeyChoiceEvent）
  └─ 玩家选择 → Event 执行 → 状态更新 + 分析图更新
```

#### ③ 白天·投票会议（3-5 轮）

```
每轮结构：
  Step 1：规则为每个 NPC 计算本轮 Intent（分析图 + 目标 + 行动指导图）
  Step 2：NPC 按顺序发言（LLM：Intent + 性格 → 2句话）
  Step 3：AnalysisChartEngine 标记 KeyNPC
           （条件：goals 含 protect/eliminate 相关角色，或 affinity > 60）
  Step 4：KeyNPC 追加回应（LLM：Intent + 性格）
           非 KeyNPC 静默，不触发 LLM 调用
  Step 5：所有 NPC 分析图更新（含 KeyNPC 沉默异常检测）
  Step 6：系统生成玩家 2-4 个应对选项
  Step 7：玩家选择 → DialogueEvent 写入公开时间线
  Step 8：玩家发言立即写入所有 NPC 分析图（实时生效）

最终投票轮：
  Step 1：玩家可选择"委托投票"某 NPC
           └─ 委托公告写入 DialogueEvent（visibility: 'public'）
           └─ GameState.voteDelegate = npcId
  Step 2：委托人先投票（可见），玩家观察后再投
  Step 3：所有 NPC 各自投票
           └─ 投票目标 = 自身分析图中 wolfProbability 最高者
           └─ protect/eliminate 目标可覆盖此逻辑
  Step 4：玩家投票
  Step 5：规则计票：
           └─ 最高票 → ElimEvent
           └─ 平票 → 追加一轮自辩（仅平票者发言）
           └─ 再平票 → 无人死亡，进入夜晚
  Step 6：GoalSystem.checkTriggers()（如被淘汰者的关系触发目标变化）
```

#### ④ 夜晚

```
仪式规则检查：
  └─ GameState.ritualRule 持续有效
  └─ 玩家若违反 → 生成 DeathEvent（玩家自身）

狼人密谋：
  Step 1：规则为每只狼生成 Intent（最想杀谁）
  Step 2：所有狼 Intent 一致 → 直接确定目标（无 LLM 调用）
  Step 3：Intent 分歧 → LLM 生成密谋对话（visibility:'hidden'）
          LLM 输出格式：{ finalTarget: string, dialogue: string[] }
  Step 4：规则验证 finalTarget（必须是存活非狼人）
  Step 5：生成 KillEvent

目击者计算（规则）：
  └─ 与死亡地点相同 → 加入目击者列表
  └─ 目击者获得 ClueEvent（visibility: [witnessIds]）

P2 待定：人类可选择自杀，抵消当夜狼人击杀名额
```

#### ⑤ 黎明

```
1. 生成 DeathAnnouncementEvent（visibility:'public'）
2. 目击者的 ClueEvent 写入其个人视角
3. AnalysisChartEngine.updateAll()：
   └─ 所有存活角色分析图更新
   └─ KeyNPC 行为异常检测：
      · 预期有反应的角色若沉默 → wolfProbability +0.25
      · 清除已触发的 BehaviorExpectation
4. GoalSystem.checkTriggers()：
   └─ 检测死亡/身份揭露等关键事件 → 触发目标变化
5. LLM：为 KeyNPC 生成黎明反应（Intent: shock/suspicion/relief）
6. 胜负判定：
   └─ 狼人全灭 → 好人胜
   └─ 狼人数 ≥ 好人数 → 狼人胜
   └─ 未结束 → 进入下一天 ②
```

### ⑥ 结局

```
Step 1：展示胜负结果 + 狼人身份揭示
Step 2：玩家可点击任意角色查看完整档案：
  - 真实身份（狼/好人 + 具体角色职能）
  - 目标历史（初始目标 + 中途变化记录及触发原因）
  - 分析图快照（最终轮对每人的 wolfProbability）
  - 关键发言回放（3-5 条代表性 DialogueEvent）
Step 3：玩家副目标达成情况（保护恋人？消灭仇人？）
```

---

## 六、AI 互动三场景

### 场景 A：投票会议 NPC 互相回应

```
事件触发（A 发言指控 B）
  → AnalysisChartEngine 标记 KeyNPC
    （goals 含 protect/eliminate B，或 affinity(B) > 60）
  → KeyNPC 本轮追加发言（LLM 调用）
  → 非 KeyNPC 静默
  → 所有人分析图更新
  → 检测"应该反应却沉默"的 KeyNPC → wolfProb 上升
```

### 场景 B：白天背后私下对话（纯规则）

```
规则根据关系图 + 当天事件自动生成对话摘要
  → 写入 background_dialogue（visibility: [npc_a, npc_b]）
  → 双方分析图更新
  → 玩家不可见（某些角色能力可窥探）
  → 不触发 LLM 调用
```

### 场景 C：夜晚狼人密谋

```
所有狼 Intent 一致 → 直接确定目标，无 LLM 调用
狼人 Intent 分歧 → LLM 生成密谋对话
  → 输出：{ finalTarget: string, dialogue: string[] }
  → 规则验证 finalTarget 合法性
  → visibility: 'hidden'
```

---

## 七、行动指导图（P1，待深化）

NPC 意图计算的策略知识库，已完成调研，具体实现待设计。

**已识别的策略模板：**

| 策略 | 目标图映射 | 行为信号 | 检测规则 |
|------|-----------|---------|---------|
| 悍跳狼 | eliminate 真预言家（优先级最高） | 第一发言高调认领神职 | 早期高置信度自报身份 |
| 倒钩狼 | faction_win via 伪装 | 前期过度友好→中期翻脸 | 叙事翻转不解释 +0.15 |
| 深水狼 | survive > faction_win | 高威望+急躁却异常安静 | 性格-行为不匹配 +0.20 |
| 冲锋狼 | eliminate 真预言家（配合队友） | 投票方向与关系图不符 | 隐性配合信号 +0.10 |

**对话引导策略模板：**
- 自证邀请 / 压力试探 / 投票牵引（高威望 NPC 专属）/ 省略侦测

**待定：** wolfProbability 阈值调参 / 策略组合识别 / 更多性格-行为映射规则

---

## 八、MVP 实现优先级

**P0（必须）：**
- [ ] `ActionPointSystem`：行动点校验（服务端）
- [ ] `AnalysisChart` 数据结构 + 基础 wolfProbability 更新规则
- [ ] `BehaviorExpectation` + KeyNPC 标记 + 沉默检测
- [ ] `GoalSystem`：初始目标生成 + 基础动态变化（死亡触发）
- [ ] `IntentEngine`：accuse / defend / deflect / stay_silent / rally / probe
- [ ] `VoteMeetingManager`：3-5 轮结构 + 委托投票 + 平票处理
- [ ] LLM prompt 模板化（固定格式，≤200 tokens）
- [ ] GameEvent.visibility 访问控制
- [ ] 仪式规则持久化（ritualRule 字段）

**P1（重要）：**
- [ ] 目标优先级冲突解法
- [ ] 行动指导图基础策略库（4种狼人策略检测）
- [ ] 思维日志 → 关键节点选项生成
- [ ] 背后私下对话（纯规则）
- [ ] 结局完整档案（目标历史 + 分析图快照）
- [ ] wolfProbability 精细阈值调参

**P2（增强）：**
- [ ] 人类自杀抵消击杀机制
- [ ] 仪式规则创意解读
- [ ] 更多性格-行为异常检测规则
- [ ] 副目标达成判定完整实现

---

## 九、待定事项

| 待定项 | 优先级 | 说明 |
|--------|--------|------|
| 目标优先级冲突具体解法 | P1 | 暂定 eliminate > protect > faction_win > survive |
| 行动指导图策略内容深化 | P1 | 已有框架，需细化每条规则的触发条件和权重 |
| wolfProbability 阈值调参 | P1 | 需要实际游戏测试后调整 |
| 狼人策略组合识别 | P1 | 如悍跳+倒钩协同的识别逻辑 |
| 人类自杀抵消机制 | P2 | 抵消规则的具体判定时机 |
| 仪式规则创意解读 | P2 | 允许玩家对规则进行符合字面意思的非常规执行 |
| 行为异常检测阈值 | P1 | 沉默多少轮才算异常，需要测试 |
