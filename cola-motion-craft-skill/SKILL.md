---
name: cola-motion-craft
description: 免配置高审美动效与网页微交互聚合 Skill（整合开源 video-shotcraft 124+ 电影级镜头配方与 ui-moments 6 大物理微交互组件）。支持 1 句话为网页、产品演示、落地页与短视频注入开场、运镜分层、对撞转场、卡片陈列、果冻方块微交互、透视光效与霓虹收尾动效，彻底告别 AI 默认生硬淡入与 PPT 质感。
metadata:
  version: "1.0.0"
  licenses:
    - "Apache-2.0 (video-shotcraft by Wei Yihao / Vincent)"
    - "MIT (ui-moments by guanmo-ai)"
---

# Cola Motion Craft — 免配置开源动效与微交互配方库

> **开箱即用**：将本文件夹拖入 Cola（或任意支持 Agent Skills 的工作区）即可生效，无需安装额外环境或背诵动效术语。
> 本 Skill 完整致谢并保留上游开源协议与署名：
> - **电影级视频与前端动效配方**：`video-shotcraft`（作者 Wei Yihao / Vincent · Apache-2.0，详见 `LICENSES/VIDEO-SHOTCRAFT-APACHE-2.0.txt`）
> - **网页物理手感微交互组件**：`ui-moments`（作者 guanmo-ai · MIT，详见 `LICENSES/UI-MOMENTS-MIT.txt`）

---

## 一、7 大高频王牌招式速查（按视觉节奏递进）

当用户提出「让页面/演示更有高级动效」「别做成呆板 PPT」时，先按场景匹配下表，**必须先读取对应配方卡或组件源码再写代码**，严禁凭印象盲写生硬 `opacity` 淡入：

| 序号 | 场景分类 | 招牌动效 | 配方/源码路径 | 适用一句话场景 |
| :--- | :--- | :--- | :--- | :--- |
| **01** | **开场** | 环形卡阵标题 `orbit-ring-title-open` | `references/shotcraft/shots/opening/orbit-ring-title-open.md` | 官网 Hero 开屏、产品发布会片头 |
| **02** | **运镜与空间** | 爆炸分层视图 `exploded-view` | `references/shotcraft/shots/camera/exploded-view.md` | 展示软件架构层级、多面板 SaaS 功能拆解 |
| **03** | **转场** | 对撞开屏 `versus-slam` | `references/shotcraft/shots/transition/versus-slam.md` | 前后对比、竞品 PK、痛点反转 |
| **04** | **界面陈列** | 产品卡逐行落位 `product-card-progressive-assemble` | `references/shotcraft/shots/ui-entrance/product-card-progressive-assemble.md` | 特性卡片墙、价格表、工作流步骤依次登场 |
| **05** | **网页微交互** | 果冻玻璃方块 `jelly-pad` | `components/ui-moments/components/jelly-pad.mjs` & `.css` | 按钮/拖拽卡片挤压拉伸回弹（支持瓷白美术馆 + 珊瑚橙主题） |
| **06** | **光效与强调** | 金田式透视甩正 `kanada-perspective-snap` | `references/shotcraft/shots/effects/kanada-perspective-snap.md` | 核心卖点定格、关键数据冲击强调 |
| **07** | **收尾** | 三行霓虹跑马灯 `neon-triple-marquee` | `references/shotcraft/shots/outro/neon-triple-marquee.md` | 品牌合集收尾、标签墙滚动落版 |

---

## 二、6 大开箱即用网页微交互组件（`components/ui-moments/` · MIT）

直接复用原生无框架 ES Module + CSS（自带瓷白美术馆 `porcelain` / 暗黑彩色 `dark-color` / 黑白工业 `mono` 三套主题与真实弹簧阻尼物理模型）：

1. **`jelly-pad`（果冻方块）**：拖拽产生方向性挤压形变，松手按弹簧阻尼回弹；
2. **`pull-cord`（拉绳灯）**：下拉灯珠物理拉伸绳索，越过阈值触发暖光聚光灯点亮；
3. **`merge-drops`（融合水滴）**：SVG Gooey 滤镜实现两颗液滴靠近粘连拉丝与弹性分离；
4. **`magnet-grid`（磁吸点阵）**：光标靠近时局部点阵产生磁力偏转与微光波纹；
5. **`detent-dial`（刻度旋钮）**：带棘轮吸附档位的精密工业旋钮；
6. **`hue-orbit`（色相轨道）**：环形轨道平滑拾色交互。

---

## 三、全量 124 张镜头配方分类索引（`references/shotcraft/shots/` · Apache-2.0）

按需进入对应分类目录读取完整参数、缓动曲线与避坑说明：

- `opening/` — 开场片头与视觉钩子
- `camera/` — 3D 运镜、分层爆炸与空间纵深
- `transition/` — 对撞、裁切与高能转场
- `ui-entrance/` — 界面卡片、弹窗与布局登场
- `interaction/` — 光标点击、拖拽与实时交互演示
- `effects/` — 透视甩正、光束扫描与质感强调
- `typography/` — 动态排印与标题演绎
- `data/` — 数据计数、指标仪表与对比图表
- `rhythm/` — 节拍切镜与蒙太奇节奏
- `outro/` — 跑马灯与品牌收尾落版

---

## 四、给 AI 的 4 条硬执行纪律

1. **先读配方再动手**：选中招式后，先 `read_file` 对应 `.md` 或 `.mjs/.css`，严格保留调校好的弹簧阻尼、缓动曲线与时序配比，禁止退化成匀速 `linear` 位移。
2. **原生配色自适应**：配色跟随目标产品自身设计系统（优先清爽瓷白、瑞士红黑、钴蓝等高辨识度配色），严禁偷懒套用廉价紫蓝渐变与泛滥霓虹外发光。
3. **只动 GPU 合成属性**：动画仅操作 `transform`、`opacity`、`clip-path` 与 CSS 变量，严禁动画 `top/left/width/height`。
4. **合规与开源致谢**：二次分发时完整保留本目录内 `LICENSES/` 与 `NOTICE.md`，不得向包内混入任何第三方版权音频。
