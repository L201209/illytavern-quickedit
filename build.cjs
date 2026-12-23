const fs = require('node:fs');
const script = {
  type: 'script', enabled: true, name: '随手改 · QuickEdit',
  id: '3f601bad-50df-4fed-84dc-23780b478ab3',
  content: fs.readFileSync('index.js','utf8'),
  info: '选中文字后点铅笔。扩展设置中切换编辑模式。',
  button: { enabled: false, buttons: [] }, data: {}
};
fs.writeFileSync('QuickEdit.json', JSON.stringify(script,null,2)+'\n');
