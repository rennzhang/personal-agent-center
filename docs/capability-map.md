# 能力地图

你说“帮我写周报”，AI 去哪里找上次定好的写法？

在这个项目里，AI 会先查一份目录，叫[能力地图](../capabilities.yaml)。它记录每件事平时怎么说、做完能得到什么、去哪里读说明或调用工具。AI 找到对应项，才去读那份说明。

## 查一个说法

在项目根目录运行：

```sh
./bin/axon capabilities --query '写周报'
```

公开技能 `work-report` 登记了“写周报”。第一次查到它时，状态是 `available`。先看安装计划：

```sh
./bin/axon skills install work-report
```

这一步只显示来源、版本和目标位置。确认要用后，按[技能指南](skills.md)安装。再查一次，看状态决定下一步。

- **`available`**　地图里有这项可选技能，本地还没安装。
- **`ready`**　可以用了。用 `./bin/axon read work-report` 读取已安装的周报技能。命令可以直接运行。
- **`broken`**　运行 `./bin/axon check`，检查报错指向的文件和安装记录。

也可以试一个模板里现成的命令。

```sh
./bin/axon capabilities --query '帮我看看还有哪些待办'
./bin/axon tasks examples/tasks.md
```

第一行找到 `tasks`。第二行读取示例清单，只列出“还两本书”和“买茶”。

## 搜不到时，先看是缺说法还是缺能力

**同一件事，换了个说法。** 你平时说“还有啥没做完”，地图里却只登记了“待办”和“未完成”。在 `tasks` 原有的 `triggers` 里补上“还有啥没做完”，再用这句话查一次就行。

**有了新做法。** 比如你想让 AI 从读书笔记里摘出原文、页码和自己的想法，做成读书卡片。可以先写一份技能说明，再登记“做读书卡片”。

**需要程序来做。** 比如每次写日报都要统计待办数，可以给现有工具加个计数命令。只有你会单独要求的结果，才值得在地图里占一项。工具内部怎么读文件、怎么算数，留给工具自己处理。

查询按字面匹配，忽略大小写。可以查名称、简介或触发词的一部分。运行 `./bin/axon capabilities` 能看到全部入口，后面加 `--format json` 可让其他程序读取结果。

## 登记自己的技能

在自己的副本里新建 `.agent/skills/reading-card/SKILL.md`。如果 AI 已经建过，对照下面的例子检查即可。

```markdown
---
name: reading-card
description: 根据用户指定的读书笔记制作读书卡片。
---

只读用户指定的笔记。没有提供笔记或指定文件时，先问用户要用哪些材料。
每张卡片列出原文、页码和读者的想法。缺页码时标为待补，保留原文措辞。
只在对话里给出卡片。
```

此时运行 `./bin/axon capabilities audit`，应该能在待复核项里看到 `reading-card`。确认需要独立入口后，在 `capabilities.yaml` 的 `capabilities` 数组末尾追加一项。文件采用兼容 YAML 的 JSON 写法，记得在前一项后面加逗号。

```json
{
  "name": "reading-card",
  "kind": "skill",
  "summary": "从读书笔记中整理原文、页码和读者的想法",
  "triggers": ["做读书卡片", "整理读书摘录"],
  "entry": ".agent/skills/reading-card/SKILL.md"
}
```

`name` 要与目录名和技能开头的名称一致。用小写字母开头，后面可以有小写字母、数字和连字符。自己的技能省略 `source`，只有公开合集的技能才填 `"source": "public"`。

保存后依次运行：

```sh
./bin/axon check
./bin/axon capabilities audit
./bin/axon capabilities --query '帮我做读书卡片'
./bin/axon read reading-card
```

`reading-card` 应该从待复核项里消失，查询结果变为 `ready`。最后一条应该读出刚才的要求。再开一个对话说“帮我做读书卡片”，看它会不会先问你要用哪些笔记。

## 添加一个命令

如果你只想让 AI 帮你统计一次待办，让它读清单就够了。如果每天有个程序都要用这个数字，可以把它做成一个独立命令。

### 复用已有的清单工具

在 `modules/tools/count-open/cli.mjs` 新建下面这个文件。它调用 `tasks`，数一数输出里有几条待办。

```js
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const reader = fileURLToPath(new URL('../tasks/cli.mjs', import.meta.url));
const args = process.argv.slice(2);
if (args.length !== 1 || ['--help', '-h'].includes(args[0])) {
  console.log('用法：count-open <清单文件>');
  process.exitCode = args.length === 1 ? 0 : 2;
} else {
  const output = execFileSync(process.execPath, [reader, args[0]], { encoding: 'utf8' });
  console.log(output.split('\n').filter(line => line.includes('[ ]')).length);
}
```

### 把命令放进地图

在同一个 `capabilities` 数组里追加下面这项。命令的 `kind` 是 `command`，`entry` 指向 `modules/tools/` 下的程序。

```json
{
  "name": "count-open",
  "kind": "command",
  "summary": "统计清单中还剩多少件事",
  "triggers": ["还有几件事", "统计待办"],
  "entry": "modules/tools/count-open/cli.mjs"
}
```

```sh
./bin/axon check
./bin/axon capabilities --query '还有几件事'
./bin/axon count-open examples/tasks.md
```

应该查到 `count-open`，最后一条输出 `2`。把清单路径换成一个不存在的文件，命令应该报错。文件打不开时，报“还剩 0 件”会让人以为全做完了。

## 统一命令入口

`axon` 是我给[仓库自带的启动文件](../bin/axon)取的名字。没有统一命名标准，也不用另装同名产品。带上 `./bin/` 就能确保用的是当前项目里的命令。

比如运行 `./bin/axon tasks examples/tasks.md` 时，[管理模块](../modules/infra/control-plane/README.md)查地图找到 `tasks` 对应的程序，再由[清单工具](../modules/tools/tasks/README.md)读文件。程序搬家时更新地图里的路径，平常用的命令就能照旧。

输入文件路径相对于终端当前目录。路径含空格时用引号包住。运行 `./bin/axon --help` 查看常用操作，运行 `./bin/axon tasks --help` 查看清单命令的参数。

### 给命令换个名字

在支持符号链接的系统上，先确认 `bin/desk` 空着，再加一个别名。

```sh
ln -s axon bin/desk
./bin/desk doctor
./bin/desk tasks examples/tasks.md
```

如果想直接改名，另选一个空着的名字，例如 `center`。从原始副本运行下面三行。

```sh
mv -i bin/axon bin/center
./bin/center doctor
./bin/center tasks examples/tasks.md
```

两种方式都应得到和原来一样的技能数量、两条待办。直接改名后，记得把副本里的项目规则、初始化说明和命令示例一并改成新名字。

## 离线审计能力地图

可以直接对 AI 说“审计能力地图，逐项说明哪些值得登记，哪些需要我确认”。也可以在项目根目录自己查看：

```sh
./bin/axon capabilities audit
./bin/axon capabilities audit --format json
./bin/axon read capability-sync
```

前两条做同一次检查，分别给人和程序看。最后一条显示[内置审核流程](../.agent/skills/capability-sync/SKILL.md)。审计只读本地文件，建议留在对话里，地图由你决定是否修改。

| JSON 字段 | 怎么处理 |
| --- | --- |
| `ready` | 已登记且通过文件检查的入口。审计不会运行这些命令。 |
| `available` | 尚未安装的可选技能，按需安装。 |
| `problems` | 优先核对报错路径、技能名称和安装记录。 |
| `reviewCandidates` | 复核未登记的 `.agent/skills/*/SKILL.md` 和多项共用的触发词。触发词比较会忽略大小写，合并连续空白。 |

例如两个技能都登记了“评审”，先查 `./bin/axon capabilities --query '评审'`，看两者各自要读什么、交付什么。可以保留两个选项，也可以建议改成“文档评审”和“联合审查”。只有候选时，审计仍然成功。

## English quick start

From the project root, run `./bin/axon capabilities --query '写周报'` to find `work-report`. An `available` skill is optional. Preview its installation with `./bin/axon skills install work-report`. Once installed, use `./bin/axon read work-report`.

Run `./bin/axon capabilities audit` for an offline, read-only check. Add `--format json` for a structured report. Fix `problems` first. Ask your agent to “review the capability map” or read the procedure with `./bin/axon read capability-sync`. Review unregistered local skills and shared triggers before editing the map yourself. After any edits, run `./bin/axon check`, repeat the audit and query the phrase you expect to match.

## 工作区检查

改完地图运行 `./bin/axon check`。它会报告重名、重复入口、文件缺失、技能名称不一致和已安装文件被改动等问题。`./bin/axon doctor` 还会检查工作区文件、偏好和可用数量。两条命令都只读。

[回到使用指南](README.md)
