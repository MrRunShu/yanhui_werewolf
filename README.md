# 盐灰狼人杀

一个以**高中校园**为背景的单人 AI 狼人杀游戏。你扮演刚刚转学来的新同学，通过与 NPC 对话、收集线索、参与投票，找出隐藏在班级里的狼人。

所有 NPC 由 Claude 驱动，拥有独立的信念、目标和意图，会说谎、会结盟、会在你面前沉默。

---

## 玩法

- **你是旁观者**：以转学生身份观察一切，没有阵营压力，用行动点和 NPC 对话
- **每天 3 个行动点**：用于与 NPC 交谈，阶段切换时自动恢复
- **白天**：自由对话、收集线索、参与投票放逐
- **夜晚**：狼人秘密决定今夜目标，结果次日公布
- **胜利条件**：好人阵营找出并放逐全部狼人获胜；狼人数量 ≥ 好人时狼人获胜

---

## 快速开始

**前置条件：** Node.js 18+，Anthropic API Key

```bash
git clone https://github.com/MrRunShu/yanhui_werewolf.git
cd yanhui_werewolf
npm install

# 配置 API Key
echo "ANTHROPIC_API_KEY=sk-..." > .env.local

npm run dev
# 访问 http://localhost:3000
```

### 运行测试

```bash
npm test
```

65 个单元测试，覆盖所有引擎模块。

---

## 技术架构

```
engine/                   纯函数游戏引擎（GameState in → GameState out）
  GameState.ts              核心类型（事件、角色、意图、目标、信念图）
  TimelineRecorder.ts       基于 knownBy 的事件可见性分发
  CharacterSystem.ts        角色抽取与角色分配
  PhaseManager.ts           日夜阶段状态机
  ActionPointSystem.ts      行动点消耗与重置
  GoalSystem.ts             角色目标生成与动态变化（死亡触发）
  AnalysisChartEngine.ts    信念图更新、狼人队友感知、沉默异常检测
  IntentEngine.ts           意图计算（基于目标+信念）、首发言人算法
  VoteMeetingManager.ts     多轮投票、平票处理、委托投票
  WerewolfRules.ts          胜负判定、投票计票、玩家淘汰

llm/                      Claude API 调用层
  DialogueAgent.ts          NPC 对话生成（Intent 驱动 prompt）
  NpcBehavior.ts            狼人夜间目标决策

app/api/                  Next.js API 路由
  game/route.ts             开局、推进阶段
  action/route.ts           玩家行动（含行动点校验）
  vote-meeting/route.ts     投票会议全流程

components/               React UI 组件
  StartScreen.tsx           开始界面
  TimelinePanel.tsx         左侧时间线（公开事件流）
  DialoguePanel.tsx         中央对话区 + 角色选择
  ClueBoard.tsx             右侧线索板
  GameOverScreen.tsx        结局界面

scenarios/school/         剧本数据
  scenario.json             场景设定
  characters.json           10 名 NPC（性格、秘密、人际关系）
```

### 事件可见性系统

每个 `GameEvent` 携带 `knownBy: string[]` 字段，记录哪些角色知道这件事：

| 方法 | 可见范围 |
|------|---------|
| `recordToAll` | 所有存活角色（死亡公告、阶段切换） |
| `recordToWolves` | 仅狼人（夜间会议） |
| `recordEvent` | 精确指定（对话双方） |
| `recordSystem` | 仅写入日志，不更新任何角色视角 |

只有 `knownBy` 包含 `"protagonist"` 的事件才会出现在玩家时间线上。

### NPC AI 决策流

```
GameState
  └─ GoalSystem          → 目标列表（生存 / 阵营胜利 / 保护 / 消灭）
  └─ AnalysisChartEngine → 信念图（每人对其他人的狼人概率估计）
  └─ IntentEngine        → 本轮意图（accuse / defend / deflect / probe...）
  └─ DialogueAgent       → 将意图注入 prompt，生成对话
```

---

## API 参考

### `POST /api/game`

| action | 参数 | 说明 |
|--------|------|------|
| `start` | `playerCount?` | 开始新游戏，默认抽取 8 名 NPC |
| `advance_phase` | `id` | 推进阶段，夜晚自动触发狼人决策 |

### `POST /api/action`

玩家行动，消耗 1 个行动点。行动点耗尽返回 `400`，推进阶段后恢复为 3。

```json
{ "gameId": "...", "input": "你昨晚去哪了？", "targetId": "zhang_wei" }
```

### `POST /api/vote-meeting`

| action | 说明 |
|--------|------|
| `start` | 开始投票会议 |
| `cast_vote` | 投票（`voterId` → `targetId`） |
| `set_delegate` | 委托某 NPC 代为投票 |
| `tally` | 计票并放逐，平票时进入第二轮 |

---

## 剧本：盐城第一高中

> 一所普通的高中，高二三班。最近班里发生了一系列奇怪的事件，同学们人心惶惶。你是刚刚转来的新同学，对这里的一切都感到陌生。

每局从 10 名 NPC 中随机抽取指定数量出场，随机分配 2 名狼人。

| 角色 | 班级身份 | 性格 |
|------|---------|------|
| 林小红 | 文艺委员 | 内敛、敏感、保护欲强 |
| 张伟 | 班长 | 强势、有组织力、善于伪装 |
| 王芳 | 学习委员 | 聪明、谨慎、表面温和 |
| 陈强 | 体育委员 | 冲动、忠诚、不善思考 |
| 李明 | 普通学生 | 观察力强、多疑、话少 |
| 赵雪 | 班花 | 外向、善于社交、隐藏自我 |
| 刘刚 | 转学生 | 边缘人、秘密多、孤僻 |
| 周婷 | 生活委员 | 热情、八卦、容易相信别人 |
| 吴磊 | 学生会成员 | 野心勃勃、理性、擅长操控 |
| 何宇 | 差生 | 叛逆、直接、对权威反感 |

---

## 开发计划

- [ ] NPC 主动发言轮次（白天公开讨论）
- [ ] 特殊能力实现（预言家查验、女巫救人/毒人）
- [ ] 更多剧本场景
- [ ] 游戏存档与回放

---

## Tech Stack

- **Next.js 15** + **React 19**
- **TypeScript**
- **@anthropic-ai/sdk** — Claude API（NPC 对话 & 决策）
- **Jest + ts-jest** — 单元测试
