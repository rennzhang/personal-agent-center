# 能力地图

你说“帮我写周报”，AI 去哪里找上次定好的写法？

在这个项目里，AI 会先查一份目录，叫[能力地图](../capabilities.yaml)。它记录每件事平时怎么说、做完能得到什么、去哪里读说明或调用工具。AI 找到对应项，才去读那份说明。

## 查一个说法

在项目根目录运行：

```sh
./bin/axon capabilities --query '写周报'
```

刚拿到的模板里还没有周报技能，会显示 `No matches`。如果你跟着[使用指南](README.md)加过这个技能，应该能查到 `weekly-report`。看结果里的状态就知道下一步做什么。

- **`ready`**　可以用了。技能用 `./bin/axon read weekly-report` 读取说明，命令则可以直接运行。
- **`available`**　这是可选的公开技能，先[预览安装计划](skills.md)。
- **`broken`**　运行 `./bin/axon check`，检查报错指向的文件和安装记录。

也可以试一个模板里现成的命令。

```sh
./bin/axon capabilities --query '帮我看看还有哪些待办'
./bin/axon tasks examples/tasks.md
```

第一行找到 `tasks`。第二行读取示例清单，只列出“还两本书”和“买茶”。

## 搜不到时，先看是缺说法还是缺能力

**同一件事，换了个说法。** 你平时说“还有啥没做完”，地图里却只登记了“待办”和“未完成”。在 `tasks` 原有的 `triggers` 里补上“还有啥没做完”，再用这句话查一次就行。

**有了新做法。** 比如你想让 AI 每次按同一套要求整理周报。先写一份技能说明，再把“写周报”登记到地图。

**需要程序来做。** 比如每次写日报都要统计待办数，可以给现有工具加个计数命令。只有你会单独要求的结果，才值得在地图里占一项。工具内部怎么读文件、怎么算数，留给工具自己处理。

查询按字面匹配，忽略大小写。可以查名称、简介或触发词的一部分。运行 `./bin/axon capabilities` 能看到全部入口，后面加 `--format json` 可让其他程序读取结果。

## 登记自己的技能

以周报为例，在自己的副本里新建 `.agent/skills/weekly-report/SKILL.md`。如果 AI 已经建过，对照下面的例子检查即可。

```markdown
---
name: weekly-report
description: 根据用户指定的笔记起草周报。
---

只读用户指定的笔记。没有提供笔记或指定文件时，先问用户要用哪些材料。
合并同一件事的记录，写清进展和依据。标题和正文都写明核实到哪一步。
只有测试记录时写“测试环境验证通过”，正式发布和线上表现另列为待确认。
把缺少依据的结论改成问题，单独列给用户。只在对话里给草稿。
```

接着在 `capabilities.yaml` 的 `capabilities` 数组末尾追加一项。文件采用兼容 YAML 的 JSON 写法，记得在前一项后面加逗号。

```json
{
  "name": "weekly-report",
  "kind": "skill",
  "summary": "把指定笔记整理成周报草稿，列出待确认的问题",
  "triggers": ["写周报", "整理周报", "帮我把上周的工作整理一下"],
  "entry": ".agent/skills/weekly-report/SKILL.md"
}
```

`name` 要与目录名和技能开头的名称一致。用小写字母开头，后面可以有小写字母、数字和连字符。自己的技能省略 `source`，只有公开合集的技能才填 `"source": "public"`。

保存后依次运行：

```sh
./bin/axon check
./bin/axon capabilities --query '帮我写周报'
./bin/axon read weekly-report
```

最后一条应该读出刚才的写作要求。再开一个对话说“帮我写周报”，看它会不会先问你要用哪些笔记。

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

## 工作区检查

改完地图运行 `./bin/axon check`。它会报告重名、重复入口、文件缺失、技能名称不一致和已安装文件被改动等问题。`./bin/axon doctor` 还会检查工作区文件、偏好和可用数量。两条命令都只读。

程序可以查出入口文件丢了，却很难判断“帮我评审”指的是润色文档还是请多个模型各自找问题。遇到这种情况，我会先问清想要的结果，再决定是否补充“文档评审”和“联合审查”这类更具体的说法。

[回到使用指南](README.md)
