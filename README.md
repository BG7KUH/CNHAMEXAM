# 火腿上岸 · CN HAM EXAM

中国业余无线电台 A / B / C 类操作技术能力验证的在线练习与模拟考试网站。纯前端实现，无后端服务，答题记录只保存在当前浏览器本地。

- 作者：BG7KUH · <https://bg7kuh.github.io/>
- 许可：[MIT](./LICENSE)

## 功能

- **题库**：A 类 683 题、B 类 1143 题、C 类 1282 题，共 3108 题，包含答案、解析、速记口诀、章节分类与附图。
- **练习**：支持顺序练习和随机练习；单选题点击即判，多选题提交后判分，需与标准答案完全一致；答完显示对错、解析与速记；可开启“答对后自动下一题”；练习进度自动保存，可随时继续。
- **模拟考试**：按各类别规则抽取单选与多选题组卷，限时作答，交卷前不显示对错，倒计时归零自动交卷；交卷后给出是否合格、得分、用时与逐题解析；考试中可标记题目，交卷后标记同步到标记题；关闭或刷新页面后计时不暂停，可继续作答。
- **题本**：错题本、收藏夹、标记题，支持按类别筛选、查看解析、移出及专项重练；错题连续答对 2 次后记为已掌握，再答错则回到待巩固。
- **我的档案**：首次访问时在本地生成形如 `HAM-7K2M9Q` 的档案编号，无需注册登录；记录作答统计、题库覆盖度、今日目标、近 7 天答题量、未完成的练习与考试、模考历史；可修改昵称、开关自动下一题、导出/导入 JSON 备份、清空学习数据。
- **其它**：支持 PWA 安装与离线使用；题目附图可点击放大；适配桌面与手机，手机答题页的主要操作集中在底部固定操作栏。

### 模拟考试规则

| 类别 | 题库量 | 组卷 | 时间 | 合格分 |
| --- | --- | --- | --- | --- |
| A 类 | 683 题 | 40 题（32 单选 + 8 多选） | 40 分钟 | 30 分 |
| B 类 | 1143 题 | 60 题（45 单选 + 15 多选） | 60 分钟 | 45 分 |
| C 类 | 1282 题 | 90 题（70 单选 + 20 多选） | 90 分钟 | 70 分 |

考试中未作答的题按错误计分，但不计入错题本；答错的题会计入错题本。

### 快捷键

练习与重练页：`1–4` / `A–D` 选择选项，`Enter` 提交或下一题，`←` / `→` 切换题目，`F` 收藏，`G` 标记。考试页：`1–4` / `A–D` 选择选项，`←` / `→` 切换题目，`F` 收藏，`G` 标记。

## 技术栈

- Vite 8、React 19、TypeScript 5
- react-router-dom 7（使用 `HashRouter`）
- 状态管理：基于 `useSyncExternalStore` 的轻量 store，持久化到 `localStorage`
- 样式：原生 CSS，无 UI 框架
- 字体：`@fontsource/barlow-condensed`、`@fontsource-variable/jetbrains-mono`，中文使用系统字体
- 图标：lucide-react
- PWA：vite-plugin-pwa

## 本地运行

环境要求：Node.js `^20.19.0` 或 `>=22.12.0`。

```bash
npm install
npm run dev        # 开发服务器 http://127.0.0.1:5173
npm run build      # 类型检查 + 生产构建，输出到 dist/
npm run preview    # 预览构建产物 http://127.0.0.1:4173
npm run typecheck  # 仅 TypeScript 类型检查
```

## 部署

`vite.config.ts` 中设置了 `base: './'`，路由采用 hash 模式，`dist/` 可直接部署到任意静态托管的任意路径，无需配置服务端重写规则。A / B / C 三个题库以动态 `import()` 分别打包，进入对应类别时才加载。

使用 GitHub Pages：仓库包含 `.github/workflows/deploy.yml`，推送到 `main` 分支后，在仓库 Settings → Pages 中将 Source 设为 GitHub Actions 即可，之后每次推送会自动构建并发布。

## 目录结构

```
├─ public/
│  ├─ favicon.svg、icons/            站点图标与 PWA 图标
│  └─ questions/images/              题目附图
├─ src/
│  ├─ data/{A,B,C}.json              归一化后的三类题库
│  ├─ lib/
│  │  ├─ meta.ts                     考试规则、章节、数据来源等常量
│  │  ├─ utils.ts                    判分、洗牌、抽题、时间与日期工具
│  │  ├─ storage.ts                  档案与数据的读写、校验、清洗、备份
│  │  ├─ store.ts                    全局状态与业务操作
│  │  ├─ selectors.ts                统计与聚合查询
│  │  └─ questions.ts                题库动态加载、缓存与附图地址
│  ├─ types.ts                       类型定义
│  ├─ components/                    Brand、Modal、QuestionCard、Layout 等
│  ├─ pages/
│  │  ├─ HomePage.tsx                首页：A / B / C 类别选择
│  │  ├─ PracticeLandingPage.tsx     练习入口
│  │  ├─ PracticePage.tsx            顺序 / 随机练习
│  │  ├─ ExamLandingPage.tsx         模拟考试入口
│  │  ├─ ExamPage.tsx                考场、交卷、成绩与答卷解析
│  │  ├─ ReviewPage.tsx              错题本 / 收藏夹 / 标记题
│  │  ├─ ReviewStudyPage.tsx         题本专项重练
│  │  └─ ProfilePage.tsx             我的档案、统计、设置与备份
│  ├─ styles/index.css               全部样式
│  ├─ App.tsx                        路由表
│  └─ main.tsx                       入口
├─ index.html
├─ vite.config.ts
└─ tsconfig.json
```

### 路由

| 路径 | 页面 |
| --- | --- |
| `#/`、`#/?bank=A\|B\|C` | 首页 / 类别选择 |
| `#/practice` | 练习入口（`?mode=sequential` / `?mode=random`） |
| `#/practice/:bank` | 练习页（`A` / `B` / `C`） |
| `#/exam` | 模拟考试入口 |
| `#/exam/:bank` | 考场与成绩页 |
| `#/review?tab=wrong\|favorites\|flagged&bank=all\|A\|B\|C` | 题本 |
| `#/review/study/:kind?bank=` | 题本重练 |
| `#/me` | 我的档案 |

## 本地数据

- 档案信息保存在 `localStorage` 的 `huotui:profile:v1`
- 学习数据保存在 `huotui:data:v1:<档案编号>`，包括答题记录、错题、收藏、标记、模考历史、未完成的练习与考试、设置
- 所有数据只在浏览器本地，不会上传；更换设备或清理浏览器数据前，请在「我的档案」导出 JSON 备份

## 数据来源

- 官方题库：中国无线电协会业余无线电分会（CRAC）发布的《新版业余无线电台操作技术能力验证题库（2025 年版）》，<https://www.crac.org.cn/>
- 题库数据集：[xiedada05/crac-amateur-radio-exam-questions-2025-csv](https://github.com/xiedada05/crac-amateur-radio-exam-questions-2025-csv)（WTFPL）
- 题解与速记：[AlliotTech/ham-exam-web](https://github.com/AlliotTech/ham-exam-web)

`src/data/{A,B,C}.json` 为归一化后的题库，字段使用缩写：`j`（J 码）、`p`（考纲代码）、`topic`（章节）、`answers`（答案键数组）、`image`（附图文件名）。题目附图位于 `public/questions/images/`。

本项目为个人学习项目，与 CRAC 及上述仓库作者无隶属关系。模拟成绩与解析仅供参考，请以官方发布的题库和考试规则为准。

## 许可

- 项目源代码采用 [MIT](./LICENSE) 许可。
- 题库内容来自 CRAC 公开发布的题库，版权归 CRAC 所有；题解、速记文字来自上述上游仓库，版权归原作者所有。
- 如权利人认为本项目收录的内容有不当之处，请通过 issue 联系修改或删除。
