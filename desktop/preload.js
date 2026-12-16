// Tells the game it's running in the Windows test build (see DESKTOP in index.html). Nothing else of the computer
// is reachable from the page: no Node, no files, just these few values and Quit.
const { contextBridge, ipcRenderer } = require('electron');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--mm-${k}=`)) || '').split('=')[1] || '';
contextBridge.exposeInMainWorld('mmDesktop', {
  offline: true,
  version: arg('version'),
  commit: arg('commit'),
  quit: () => ipcRenderer.send('mm-quit'),
});
