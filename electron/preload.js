const { contextBridge, ipcRenderer } = require('electron');

// 暴露安全的API到渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  // 文件操作API
  writeFile: (fileName, data) => ipcRenderer.invoke('write-file', fileName, data),
  readFile: (fileName) => ipcRenderer.invoke('read-file', fileName),
  fileExists: (fileName) => ipcRenderer.invoke('file-exists', fileName),
  deleteFile: (fileName) => ipcRenderer.invoke('delete-file', fileName),
  listFiles: () => ipcRenderer.invoke('list-files'),
  
  // 获取应用路径
  getAppPath: () => ipcRenderer.invoke('get-app-path'),
  
  // 日志相关API
  getLogs: (limit) => ipcRenderer.invoke('get-logs', limit),
  getLogFiles: () => ipcRenderer.invoke('get-log-files'),
  getLogDir: () => ipcRenderer.invoke('get-log-dir'),
  writeLog: (level, message, data) => ipcRenderer.invoke('write-log', level, message, data),
  
  // 应用控制
  reloadApp: () => ipcRenderer.invoke('reload-app'),
  
  // 检查是否在Electron环境中运行
  isElectron: true,
});

