# Personal Agent Center

[简体中文](README.md) · English

[Build your own](#build-your-own) · [Explore the architecture through a weekly report (Chinese)](docs/README.md)

I might discuss a design with one agent, implement it in another session and come back days later to figure out why we chose that approach. By the time I write my weekly report, the story is scattered across conversations, commits and documents.

I call the directory where I keep my tools, working methods and pointers to those sources **Personal Agent Center (PAC)**. I usually open the project I’m working on in T3 Code. The agent reads the project’s own instructions first and consults my shared capability map when it needs another tool.

**I’m sharing the structure I use.** You can follow how it works in my daily setup and build a smaller version around your own tasks.

## How I use it

### “Help me put last week’s report together.”

The hard part is figuring out how far each piece of work actually got. My agent checks the relevant Feishu discussions and documents, Git commits and earlier AI conversations for the week. Ten mentions of the same problem belong in one entry.

Suppose we discussed a fix on Monday, committed it on Wednesday and someone asked for another look on Friday. **Can users still hit the bug?** The agent looks for release and verification records, drafts what it can substantiate and brings me any open questions. I review the draft and confirm the destination before it updates the document and reads it back.

At the end of the month, we start with the weekly reports I’ve already reviewed. We go back to the sources for unresolved items and work that happened after the last report.

### “Why did we decide that? Pick it up from there.”

I write instructions for recurring tasks and call each set a Skill. I once had a checker that looked for particular words in a Skill. Renaming a heading could fail the check. For a while, I was rewriting perfectly good instructions to make the checker happy.

Today the program catches missing files and duplicate entries. To find out whether an agent can actually follow the instructions, I give it a task.

When I revisit that checker, I can use **AI History** to recover the original discussion. Then I ask the agent to try two changes in a copy. A renamed heading should pass. A missing file should produce an error that identifies the file. That tells me whether the original decision still holds. [How the design evolved](docs/evolution.md)

### “Have an agent who didn’t build this try it from scratch.”

While building PAC, we used a fresh session in T3 Code to simulate a first-time user opening a clean copy. Could the agent find the instructions and show a plan before writing anything?

It found the setup instructions and waited for approval. With Chinese and the offline checklist selected, it created a preferences file and found the two open tasks. Running setup again preserved even the file’s modification time.

I used T3 Code to divide that work. For a larger design review, I ask models to work independently before comparing their objections. If someone has a reproducible example, we try it in the project. I decide which trade-offs are worth the time.

## How an agent finds the right tool

The instructions for each agent point to the same **capability map**. It pairs phrases I use with an outcome and a path to a workflow or command. The agent reads the relevant instructions on demand.

“Write my weekly report” and “polish this weekly report” sound similar. For the first request, I grant access to the week’s work records. For the second, the agent only needs the draft I gave it.

Take “Compare these offers. I only need one box.” The map points to the shopping advisor. Its **Skill** explains how to check quantities, shipping and discounts. A bundled script does the arithmetic. In the public sample, one box costs ¥22 and two cost ¥43. The pair saves ¥0.50 per box but costs ¥21 more today. I’d buy one.

You can [run the price comparison](docs/skills.md#用样例比价) in your own copy.

I also keep short lessons for recurring situations. For example, previewing reminders should leave the record of who has already been contacted untouched. The [three sample cards](examples/experience/README.md) explain when to apply a lesson, when to skip it and how to test it.

## What you get

On December 17, 2026 my personal map listed **81 entries** covering 52 Skills, 20 commands, 7 agents and 2 extensions. I counted **48 distinct Skill directories** in my shared folder. The map also points into other modules and external locations.

Your copy comes with setup, a [map review Skill](docs/capability-map.md) and a checklist command. Run `./bin/axon capabilities audit` to find broken entries, unlisted Skills and overlapping triggers. Your agent can suggest changes for you to review. The audit leaves the map untouched.

The map also lists [18 optional Skills](https://github.com/rennzhang/skills). Install the ones you want. For example, use `work-report` to draft a weekly update, `distill` to turn a conversation into notes or `poster` to make a graphic. You choose which sources to share and where the results go.

## Build your own

Choose **Use this template** on GitHub and create a **private** copy. If you already have a local copy, open its root in your coding agent and ask

> Set up my personal agent center.

Review the plan and choose the offline checklist. After approval the agent saves your preferences, checks the workspace and finds two items in the [Chinese sample](examples/tasks.md), “还两本书” (return two books) and “买茶” (buy tea).

If the agent needs a starting point, ask it to read `AGENTS.md` at the project root. The guides are in Chinese. You can ask the agent to walk you through them in English.

Next, try [writing a weekly report from three fictional notes](docs/README.md). Open a new session to check whether the agent can find your saved preferences.

### Try it in a terminal

Use Node.js 20+ and a POSIX shell. Installing optional Skills also requires Git. Run these commands at the project root.

```sh
./bin/axon doctor
./bin/axon capabilities --query 'open tasks'
./bin/axon tasks examples/tasks.md
```

I chose `axon` as the name of the launcher included here. No standard requires that name and no separate product is needed. You can [choose another name](docs/capability-map.md#给命令换个名字).
