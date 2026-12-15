<div align="center">

# dsh-titlebar-workspace

**给 DeepSeek Harness Desktop 的顶栏加一个工作区切换器。**

> 非 DeepSeek 官方插件，社区插件。

[![简体中文](https://img.shields.io/badge/lang-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-red.svg)](README.md) [![English](https://img.shields.io/badge/lang-English-blue.svg)](README.en.md)

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![license](https://img.shields.io/badge/license-MIT-2EA44F?style=flat)](LICENSE)

</div>

![顶栏上的工作区切换器（界面预览）](assets/titlebar-preview.png)

## 安装

把本目录作为 profile bundle 安装：通过插件页，或让 `plugin_manager` 指向这个目录。装完如果顶栏没有出现，重启应用。

```sh
dsh plugin --profile desktop add github:ExcitedEven/dsh-titlebar-workspace
```

## 用法

1. 点顶栏上的工作区名字，下拉列出所有工作区。
2. 鼠标移到某个工作区（或用键盘聚焦），右侧展开它的对话列表。
3. 点工作区 = 打开最该看的那条对话：等待处理优先，其次未读，再其次运行中；同状态取最新的；空工作区则新建一条。
4. 点对话 = 直接打开它；「新建对话」会复用已有的空白对话，不会堆出一串空会话，列表保持展开让你看到结果。
5. 每条对话右侧的图标或右键菜单可以置顶/取消置顶、归档/取消归档、删除；删除需要二次确认且不可恢复。已归档的对话可从浮层底部的「已归档」展开。
6. 右键工作区行可以删除工作区：默认只移除工作区，目录和会话保留，会话进入「未分组」；勾选「同时永久删除该工作区内的 N 个会话」时会一起永久删除。
7. 工作区被删除后残留的会话会出现在「未分组」里，同样可以查看和打开；即使里面只剩已归档会话，这个分组也会显示。
8. 点外面、按 `Esc`，或者有弹窗出现时，菜单自动收起。

## 状态提示

- **黄色**：有工作区在等你（审批、计划评审、提问）。
- **绿色**：有对话跑完了，你还没看过。
- **转圈**：对话正在运行。
- 顶栏上的点取**所有工作区**里最紧急的状态，所以别的项目在等你时也能看到（悬停会显示是哪个工作区）；每个工作区行显示自己的聚合状态；每条对话行显示自己的状态点。
- 空白会话与侧栏一致：只显示当前那个「新对话」，其它空白会话隐藏，也不参与状态计算或点击选择。
- 置顶的对话排在最前；已归档的对话默认不显示，可在浮层底部「已归档」展开。
- 子会话（subagent）与侧栏一致，不显示。

## 为什么按钮在顶栏

顶栏的原生菜单在 Electron 主进程里构造，没有留给插件的扩展点。本插件把控件直接追加进顶栏菜单行（preload 在页面里建的那个菜单行），尺寸、字号、悬停色与行内控件一致，所以看起来是顶栏的一部分；侧栏收放时由这一行带着移动，不需要测量或轮询。找不到菜单行时插件什么都不渲染，也不影响其它插件。

下拉菜单与对话浮层直接挂到页面的最上层，不会被右侧栏盖住；出现真正的弹窗时会自动收起。

## 要求与限制

- **仅桌面端**：普通浏览器里不渲染。
- 需要 `dsh >= 0.2.0`（`dsh.engines.dsh`）。
- 运行时零依赖；源码是 TypeScript（`src/`），`lib/` 是 `npm run build` 的产物（已提交，`link:` 安装无需构建）。
- 控件直接挂进顶栏菜单行，侧栏收放时随该行移动，不做位置轮询。
- 删除会话会永久删除会话日志及相关数据，不可恢复；删除工作区默认只移除工作区，不影响目录和会话（除非在确认框里勾选同时删除会话）。
- 重启应用会重新加载插件；会话与文件都在磁盘上，不受影响。

## 卸载

设置 → 插件 → `dsh-titlebar-workspace` → 停用或卸载，顶栏控件随之消失。

## 文件结构

| 文件               | 作用                                                   |
| ------------------ | ------------------------------------------------------ |
| `src/client.ts`    | 浏览器端：顶栏控件、下拉与浮层、状态点、跳转           |
| `src/index.ts`     | Host 半区：注册删除会话/删除工作区的本地路由，调用 DSH 的会话存储与工作区服务完成清理 |
| `lib/`             | `tsc` 构建产物（`client.js`、`index.js`）              |
| `cordis.patch.yml` | bundle patch，插入一行插件                             |
| `test/`            | jsdom 测试：定位、布局变化、状态点、空白会话、点击目标、右键菜单与删除 |
| `tools/`           | 预览生成器（生成 README 里的示意图）                   |
| `assets/`          | README 截图                                            |

## 开发

```sh
npm install
npm run build     # src/ → lib/
npm test
npm run preview   # 生成 tools/titlebar-preview.html
```

## 致谢

删除流程的行为参考了 [`@michengai/dsh-archive-manager`](https://github.com/MichengAI/dsh-archive-manager)（Apache-2.0，MichengAI）的实现，代码为独立编写。

## License

MIT
