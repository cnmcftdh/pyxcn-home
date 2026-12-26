# pyxcn 个人复习资料站（果核剥壳风）

参考真实 **果核剥壳（ghxi.com）** 的视觉规范（`#F7F8FA` 灰白底、`#FFFFFF` 卡片、`#7ED321` 苹果绿主色、`56px` 白色顶栏、`1200px` 双栏 `880 + 20 + 300` 顶对齐布局、单列 `230×144` 水印缩略图列表、双圆点侧栏标题）构建的纯静态复习资料站。

> **纯净安全**：已移除全部个人软件/AI 项目占位，不包含任何内部 ID 或密钥，零外部 CDN 依赖。

## 目录结构

```text
pyxcn-home/
├── index.html   # 首页结构（56px 顶栏、双栏布局、搜索与 Markdown 阅读器弹窗）
├── styles.css   # ghxi.com 配色与响应式样式（含日间 / 夜间模式）
├── data.js      # 栏目、轮播、侧边栏卡片、复习动态与文章索引
├── app.js       # 渲染引擎、Watermark SVG 缩略图、轻量 Markdown 解析器
├── posts/       # （推荐）放置你的复习 .md 文件，如 politics-xxx.md
└── README.md    # 使用与部署说明
```

## 添加今日政治复习资料（`.md`）的方法

1. 把整理好的 `.md` 文件放到 `D:\deepseek\pyxcn-home\posts\` 目录（例如 `posts/politics-summary.md`）。
2. 在 `data.js` 的 `posts` 数组顶部追加一条记录：

```js
{
  id: 'politics-2026-12',
  title: '政治复习资料标题',
  category: 'politics',
  pinned: true,
  date: '2026-12-26',
  views: 0,
  comments: 0,
  likes: 0,
  summary: '一两句内容简介，会显示在首页列表里。',
  thumbStyle: { label: '政治', sub: 'POLITICS', color: '#F53F3F', bgTint: '#FFF5F5', icon: 'book' },
  tags: ['政治', '复习资料'],
  mdPath: './posts/politics-summary.md',
  markdown: '> 若本地 file:// 打开无法 fetch，这里放简要回退内容；HTTP/部署后会自动加载 mdPath 正文。',
}
```

3. 刷新预览 `http://127.0.0.1:8765` 即可点击阅读（支持 `#..####` 标题、表格、加粗、引用、代码块与列表）。

## 快捷键
- `/` 或 `Ctrl+K`：打开搜索弹窗
- `T`：切换日间 / 夜间护眼模式
- `Esc`：关闭阅读器 / 搜索弹窗

## 部署到 `pyxcn.dpdns.org`
1. 推送 `pyxcn-home` 目录（含 `posts/*.md`）到 GitHub 仓库。
2. 绑定 Cloudflare Pages（纯静态，无需构建命令）+ GitHub Pages 双活。
3. 绑定自定义域 `pyxcn.dpdns.org`，直连测通 `HTTP 200` 即可上线。
