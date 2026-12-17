# 给 AI 装一个技能

## 用样例比价

在项目根目录打开 AI 编程工具，试着说这句话。

> 帮我比价，我只要一盒。用购物助手自带的两份样例报价，算上运费和优惠，告诉我选哪个、能少花多少钱。如果需要安装，先给我看计划，等我确认。

AI 会找到购物助手 `shopping-advisor`。第一次用时，先确认来源是 [rennzhang/skills](https://github.com/rennzhang/skills)，安装位置是当前项目的 `.agent/skills/shopping-advisor/`。确认后，AI 就可以用 Git 下载这份技能和随附的计算脚本、样例。

**这次选单盒，少付 21 元。** 单盒到手 22 元，双盒到手 43 元。双盒摊下来每盒 21.50 元，单价低了 5 毛，但你只需要一盒。

这里的分工很简单。脚本算出总价和单价，技能（Skill）提醒 AI 还要看你实际需要几盒。你可以接着问“如果我正好要两盒呢？”按同一份报价，双盒比买两份单盒省 1 元。

### 在终端核对

如果想自己装，在项目根目录用 Node.js 20+ 和 Git 操作。先预览要下载的版本和写入位置，这一步只检查本地文件。

```sh
./bin/axon skills install shopping-advisor
```

看过计划，确认安装时再运行下面这条命令。已让 AI 装好的话，直接跳到计算。

```sh
./bin/axon skills install shopping-advisor --apply
```

装好后可以离线计算。脚本以分为单位，输出里的 `2200` 和 `4300` 分别是两种方案的到手总价。

```sh
node .agent/skills/shopping-advisor/scripts/compare-prices.mjs .agent/skills/shopping-advisor/samples/offers.json
```

## 还有哪些技能可选

PAC 自带初始化技能 `setup` 和能力地图复核技能 `capability-sync`。另外 18 个公开技能按需安装，运行 `./bin/axon skills list` 可以查看本地状态和版本。

| 想做的事 | 技能名称 |
| --- | --- |
| 起草或审阅文档 | 写作 `doc-writer`、审阅 `doc-reviewer` |
| 整理工作记录和笔记 | 周报与月报 `work-report`、提炼笔记 `distill` |
| 做海报和分享图 | `poster` |
| 对照别人的做法改进工具 | 对照学习 `learn-from`、设计命令行接口 `agent-cli-design` |
| 创建或评估技能 | `skill-creator` |
| 解释概念或做设计 | 图解 `eli5`、分析参考图 `image-to-design`、设计界面 `ui-craft` |
| 比较不同选择 | 技术调研 `research-propose`、购物比价 `shopping-advisor` |
| 让多个模型协作 | 分工 `model-conductor`、联合审查 `party-review`、方案竞选 `team-compete` |
| 复盘技能的使用过程 | `skill-reflection` |
| 导出豆包分享对话 | `doubao-exporter` |

把安装命令中的 `shopping-advisor` 换成需要的名称即可。一次装多个时，名称之间留空格。首次使用前先读技能说明，涉及浏览器、外部服务或费用的操作需要单独确认。

## 离线安装

如果电脑上已有公开技能仓库的副本，可以在预览后指定本地来源。示例里的 `../skills` 指向与 PAC 同级的仓库根目录。

```sh
./bin/axon skills install shopping-advisor --repo ../skills --apply
```

副本的 `origin` 必须是 `https://github.com/rennzhang/skills.git`，且包含[能力地图](../capabilities.yaml)中 `revision` 指定的提交。安装器只读取该版本已提交的文件。

## 更新技能

重复安装会保留已有版本。要给购物助手换个版本，按下面三步操作。

1. **选版本。** 用 `git ls-remote https://github.com/rennzhang/skills.git HEAD` 查看最新提交号。审阅改动后，把 `capabilities.yaml` 顶层的 `revision` 改成选定的 40 位小写提交号。选旧版本会回退。
2. **预览后确认。** 运行 `./bin/axon skills update shopping-advisor` 查看目标版本。确认后在命令末尾加 `--apply` 再运行。只有点名的技能会更新。
3. **核对结果。** 运行 `./bin/axon doctor` 检查文件，再用[原来的两份报价](#用样例比价)比一次。

每个技能的来源、版本和用于识别文件改动的校验值都记在 `.pac/skills.json`。Git 默认忽略下载的技能和安装记录，换一份 PAC 副本后需要重新安装。

## 安装停下了怎么办

**同名目录或文件有改动**　保留现有文件。把要留的个人版本另存到独立目录，再对照安装记录中的版本检查差异。如果提示路径含符号链接、目录缺失或记录损坏，先查报错指向的文件和备份。

**提示 `.pac/installing` 仍然存在**　先看安装进程是否还在运行。还在运行就等它结束。若已中断，按下面的顺序处理。

1. 备份 `.pac/installing/`、已装的技能目录和已有的 `.pac/skills.json`。
2. 对照安装记录，检查当前文件和临时目录里的 `old-*` 备份。版本对不上时，先保留现场，查清该恢复哪一份。
3. 确认文件与安装记录一致后，把残留的临时目录移到别处，再运行 `./bin/axon doctor`。

[回到使用指南](README.md)
