/* pyxcn.dpdns.org — 理工科 / 通用个人复习资料与学习笔记站（纯公开信息，零密钥） */
window.PYXCN_DATA = {
  site: {
    name: 'pyxcn',
    domain: 'pyxcn.dpdns.org',
    slogan: '纯净整理 · 高效复习',
    about: '个人学习与复习资料归档站，采用清爽简洁的博客列表排版，零广告、零追踪、免登录直读 Markdown 笔记。支持按数学、专业课、公共课与笔记杂谈分类归档。',
  },

  categories: [
    { id: 'all', name: '最新文章', navName: '最新', icon: 'plus', color: '#7ED321' },
    { id: 'math', name: '数学', navName: '数学', icon: 'layers', color: '#165DFF' },
    { id: 'major', name: '专业课', navName: '专业课', icon: 'code', color: '#722ED1' },
    { id: 'public', name: '公共课', navName: '公共课', icon: 'book', color: '#FF7D00' },
    { id: 'notes', name: '笔记杂谈', navName: '笔记', icon: 'bulb', color: '#0FC6C2' },
  ],

  slides: [
    {
      postId: 'site-welcome',
      eyebrow: '使用说明 · 本站公告',
      title: 'pyxcn 个人资料站',
      highlight: '纯净整理 · 直接放 .md',
      subtitle: '把复习用的 Markdown 文档放入 posts/ 目录并在配置中登记，即可在线按清爽博客样式阅读。',
      cta: '查看归档指南',
      priceTag: '纯静态',
      priceSub: '秒开免登录',
      theme: 'mint',
      motif: 'markdown',
    },
    {
      postId: 'sixiu-material-analysis-29',
      eyebrow: '公共课 · 专题整理',
      title: '思想道德与法治',
      highlight: '材料分析题复习整理',
      subtitle: '独立分题精读页面，含速查总表、考点搜索、遮挡自测与全部知识点一键复制。',
      cta: '进入专题页面',
      priceTag: '分题精读',
      priceSub: '支持一键复制',
      theme: 'sky',
      motif: 'framework',
    },
    {
      postId: 'study-method-review',
      eyebrow: '效率参考 · 复习技巧',
      title: '高效复习与整理方法',
      highlight: '极简排版 · 护眼直读',
      subtitle: '记录实用的错题复盘思路、主动回忆与考前快速过筛清单，点击右上角可切换夜间模式。',
      cta: '阅读笔记',
      priceTag: '精简版',
      priceSub: '持续补充',
      theme: 'warm',
      motif: 'politics',
    },
  ],

  sidebarCards: [
    {
      id: 'sc-archive',
      tag: '科目索引',
      title: '期末资料归档',
      sub: '数学 · 专业课 · 公共课 · 笔记',
      actionType: 'category',
      actionValue: 'all',
      bg: 'linear-gradient(125deg, #1a1f2c 0%, #2c3547 58%, #3c485e 100%)',
      accent: '#7ED321',
    },
    {
      id: 'sc-md',
      tag: '阅读体验',
      title: 'Markdown 笔记直读',
      sub: '支持标题 / 表格 / 引用 / 列表排版',
      actionType: 'post',
      actionValue: 'site-welcome',
      bg: 'linear-gradient(125deg, #0ea5e9 0%, #2563eb 100%)',
      accent: '#ffffff',
    },
    {
      id: 'sc-theme',
      tag: '护眼模式',
      title: '一键切换日间 / 夜间',
      sub: '晚上刷题看资料更柔和不刺眼',
      actionType: 'theme',
      actionValue: 'toggle',
      bg: 'linear-gradient(125deg, #65a30d 0%, #16a34a 100%)',
      accent: '#fef08a',
    },
  ],

  updates: [
    {
      user: '油猴脚本',
      date: '12月26日',
      text: '已上线 U校园 AI 助手（防判0优化版）及超星满分助手作者署名更新，均支持 /scripts/ 一键安装。',
      postId: 'unipus-ai-helper-script',
      avatarBg: '#165DFF',
      avatarText: 'U',
    },
    {
      user: '油猴脚本',
      date: '12月26日',
      text: '已上线油猴脚本目录 /scripts/ 及「超星满分助手 · DeepSeek 答题版 v2.4.2」独立安装页。',
      postId: 'chaoxing-deepseek-script',
      avatarBg: '#722ED1',
      avatarText: '脚',
    },
    {
      user: '功能上线',
      date: '12月26日',
      text: '首页已上线云记事本 /note/ 入口，输入自定义后缀即可跨设备免登录同步传字。',
      postId: 'cloud-note',
      avatarBg: '#16a34a',
      avatarText: '记',
    },
    {
      user: '公共课区',
      date: '12月26日',
      text: '已上线《思想道德与法治》材料分析题复习整理独立页面，支持分题阅读、搜索与一键复制。',
      postId: 'sixiu-material-analysis-29',
      avatarBg: '#FF7D00',
      avatarText: '公',
    },
    {
      user: '排版说明',
      date: '12月26日',
      text: '详情阅读器支持 Markdown 表格、代码块、加粗高亮、引用块与列表。',
      postId: 'study-method-review',
      avatarBg: '#165DFF',
      avatarText: 'M',
    },
  ],

  posts: [
    {
      id: 'unipus-ai-helper-script',
      title: 'UnipusAI-Helper · U校园 AI 助手（防判0优化版，一键安装）',
      category: 'notes',
      pinned: true,
      date: '2026-12-26',
      views: 0,
      likes: 0,
      summary: '基于 YSJohnson/UnipusAI-Helper 改造：新增提交前最少停留时间（默认 15s）、批量任务间隔冷却（默认 12s）与限流自动冷却重试（默认 90s），降低过快判 0 分与限流风险。',
      thumbStyle: { label: 'U校园助手', sub: '防判0优化版', color: '#165DFF', bgTint: '#EFF6FF', icon: 'layers' },
      tags: ['油猴脚本', 'U校园', 'UnipusAI-Helper', '防判0'],
      url: './scripts/unipus-ai-helper/',
      markdown: '',
    },
    {
      id: 'chaoxing-deepseek-script',
      title: '超星满分助手 · DeepSeek 答题版 v2.4.2（油猴脚本一键安装）',
      category: 'notes',
      pinned: true,
      date: '2026-12-26',
      views: 0,
      likes: 0,
      summary: '直连 DeepSeek 官方接口的油猴脚本：看题推演后自动填写答案，内置三判复核、后台保活与代码题运算符修复，支持章节测验、作业与考试。',
      thumbStyle: { label: '油猴脚本', sub: 'v2.4.2', color: '#722ED1', bgTint: '#F5F3FF', icon: 'code' },
      tags: ['油猴脚本', 'Tampermonkey', 'DeepSeek', '超星学习通'],
      url: './scripts/chaoxing-deepseek/',
      markdown: '',
    },
    {
      id: 'cloud-note',
      title: '在线云记事本（/note/）— 免登录多端同步',
      category: 'notes',
      pinned: true,
      date: '2026-12-26',
      views: 0,
      likes: 0,
      summary: '跨设备免 VPN 临时传字与剪贴板同步：访问 pyxcn.dpdns.org/note/自定义名 即可读写，输入自动云端保存，支持手机与电脑实时同步及纯文本模式。',
      thumbStyle: { label: '云记事本', sub: '/note/', color: '#16a34a', bgTint: '#F0FDF4', icon: 'doc' },
      tags: ['云记事本', '工具', '同步', 'note'],
      url: '/note/',
      markdown: '',
    },
    {
      id: 'site-welcome',
      title: '本站说明与复习资料归档指南（支持直接放 Markdown 文件）',
      category: 'notes',
      pinned: true,
      date: '2026-12-26',
      views: 0,
      likes: 0,
      summary: '本站用于个人学习与复习资料归档，界面清爽无广告。本文介绍如何把写好的 .md 笔记快速挂到对应科目下在线阅读。',
      thumbStyle: { label: '说明', sub: 'GUIDE', color: '#7ED321', bgTint: '#F6FCEE', icon: 'doc' },
      tags: ['公告', 'Markdown', '归档指南'],
      markdown: `## 关于本站

这是一个轻量、纯净、免登录的**个人复习资料站**，按 \`数学\`、\`专业课\`、\`公共课\`、\`笔记杂谈\` 四个分类组织，方便电脑与手机随时打开查阅。

- **零广告零追踪**：没有弹窗、没有外部 CDN 依赖，国内网络直连秒开。
- **日间 / 夜间模式**：点击右上角小太阳按钮，或按键盘 \`T\` 键即可切换护眼深色模式。
- **快速搜索**：点击右上角放大镜，或按键盘 \`/\` / \`Ctrl+K\` 即可检索标题与正文关键词。

## 如何新增一份复习资料（.md）

1. 把你的 \`.md\` 文件放到 \`D:\\deepseek\\pyxcn-home\\posts\\\` 目录下。
2. 打开 \`data.js\`，在 \`posts\` 数组里新增一条记录并填写 \`mdPath: './posts/你的文件名.md'\`。
3. 刷新浏览器，点击文章标题就能直接按排版好的网页样式阅读。`,
    },
    {
      id: 'sixiu-material-analysis-29',
      title: '《思想道德与法治》材料分析题复习整理',
      category: 'public',
      pinned: true,
      date: '2026-12-26',
      views: 0,
      likes: 0,
      summary: '按绪论至第六章分题整理的独立复习页面（配套 2023 年版教材，ISBN 978-7-04-059902-2），支持单题精读、遮挡自测、知识点搜索与一键复制题目和答案。',
      thumbStyle: { label: '思想政治', sub: '2023年版教材', color: '#15803d', bgTint: '#F0FDF4', icon: 'book' },
      coverImage: './assets/book-sixiu-2023.jpg',
      tags: ['公共课', '思想政治', '思想道德与法治', '期末复习'],
      url: './public/politics/',
      markdown: '',
    },
    {
      id: 'study-method-review',
      title: '考前高效复习与错题复盘方法整理',
      category: 'notes',
      pinned: false,
      date: '2026-12-25',
      views: 0,
      likes: 0,
      summary: '总结适合理工科刷题与公共课速记的复习节奏：错题归因、框架记忆、主动回忆与考前三天快速过筛清单。',
      thumbStyle: { label: '方法', sub: 'METHOD', color: '#0FC6C2', bgTint: '#F0FCFB', icon: 'bulb' },
      tags: ['学习方法', '复盘', '效率'],
      markdown: `## 1. 先打通题型，再补细节

理工科复习重在**典型题型与推导逻辑**：把同类题的通用解法写成 3–5 步模板，考前只回看容易卡壳的转折步骤。

## 2. 主动回忆 > 重复通读

合上资料，试着写出关键公式、定理条件或核心结论；写不出来的地方才是真正需要重点标记的薄弱项。

## 3. 轻重分级

- \`★★★\`：高频必会，考前必须熟练上手。
- \`★★\`：理解掌握，能独立推导或复述要点。
- \`★\`：了解即可，选择题能准确辨认。`,
    },
  ],
};
