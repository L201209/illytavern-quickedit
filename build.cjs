const fs = require('node:fs');
const script = {
  type: 'script', enabled: true, name: '随手改 · QuickEdit',
  id: '3f601bad-50df-4fed-84dc-23780b478ab3',
  content: fs.readFileSync('index.js','utf8'),
  info: 'v1.1.0 · PC 选中正文后点击编辑或按 F2，Ctrl / ⌘ + Enter 保存，Esc 取消。TT iOS 长按选字后点铅笔。在扩展设置中切换模式。',
  button: { enabled: false, buttons: [] }, data: {}
};
fs.writeFileSync('QuickEdit.json', JSON.stringify(script,null,2)+'\n');
