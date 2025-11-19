const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs');
const logger = require('./logger');

// ===== 修复 ICU 数据文件路径问题 =====
// 必须在 app.ready 之前设置，否则会报错
if (process.platform === 'win32') {
  console.log('=== ICU 数据文件诊断信息 ===');
  console.log('process.execPath:', process.execPath);
  console.log('process.resourcesPath:', process.resourcesPath);
  console.log('__dirname:', __dirname);
  console.log('app.isPackaged:', app.isPackaged);
  
  // 尝试多个可能的路径
  const possiblePaths = [
    // 便携版路径（exe 所在目录）
    path.join(process.execPath, '..'),
    // resources 目录
    process.resourcesPath,
    // __dirname 的上级目录
    path.join(__dirname, '..'),
    // exe 所在目录（使用环境变量）
    process.env.PORTABLE_EXECUTABLE_DIR,
  ].filter(Boolean); // 过滤掉 undefined

  console.log('尝试查找 icudtl.dat 的路径:', possiblePaths);

  let icuFound = false;
  for (const basePath of possiblePaths) {
    const icuPath = path.join(basePath, 'icudtl.dat');
    const exists = fsSync.existsSync(icuPath);
    console.log(`检查路径: ${icuPath} - ${exists ? '存在' : '不存在'}`);
    
    if (exists) {
      console.log(`✓ 找到 ICU 数据文件: ${icuPath}`);
      console.log(`设置 icu-data-dir 为: ${basePath}`);
      app.commandLine.appendSwitch('icu-data-dir', basePath);
      icuFound = true;
      break;
    }
  }

  if (!icuFound) {
    console.error('✗ 错误: 未找到 icudtl.dat 文件，应用可能无法正常运行');
    console.error('已尝试的所有路径:', possiblePaths);
  }
  console.log('=== ICU 诊断信息结束 ===\n');
}

// 数据存储目录 - 延迟初始化
let DATA_DIR = null;

function getDataDir() {
  if (!DATA_DIR) {
    DATA_DIR = path.join(app.getPath('userData'), 'data');
  }
  return DATA_DIR;
}

// 确保数据目录存在
async function ensureDataDir() {
  try {
    const dataDir = getDataDir();
    await fs.mkdir(dataDir, { recursive: true });
  } catch (error) {
    console.error('创建数据目录失败:', error);
  }
}

// 清理临时文件
async function cleanupTempFiles() {
  try {
    const dataDir = getDataDir();
    const files = await fs.readdir(dataDir);
    
    for (const file of files) {
      if (file.endsWith('.tmp')) {
        const filePath = path.join(dataDir, file);
        try {
          await fs.unlink(filePath);
          console.log(`已清理临时文件: ${file}`);
        } catch (error) {
          console.warn(`清理临时文件失败: ${file}`, error);
        }
      }
    }
  } catch (error) {
    console.error('清理临时文件时出错:', error);
  }
}

// 修复损坏的JSON文件（只修复损坏的文件，不主动创建）
async function repairCorruptedFiles() {
  const dataDir = getDataDir();
  // 只检查 classes.json，其他表使用班级隔离的动态文件名
  const dataFiles = [
    'classes.json'
  ];
  
  for (const fileName of dataFiles) {
    try {
      const filePath = path.join(dataDir, fileName);
      
      // 检查文件是否存在
      try {
        await fs.access(filePath);
      } catch {
        // 文件不存在，跳过（让前端应用自己创建）
        console.log(`文件不存在，跳过: ${fileName}`);
        continue;
      }
      
      // 读取文件内容
      const content = await fs.readFile(filePath, 'utf-8');
      const trimmedContent = content.trim();
      
      // 如果文件为空，修复为空数组
      if (!trimmedContent) {
        await fs.writeFile(filePath, '[]', 'utf-8');
        console.log(`修复空文件: ${fileName}`);
        continue;
      }
      
      // 尝试解析JSON
      try {
        JSON.parse(trimmedContent);
        // 解析成功，无需修复
      } catch (parseError) {
        console.warn(`发现损坏的文件: ${fileName}, 正在修复...`);
        
        // 备份原文件
        const backupPath = filePath + '.corrupted.' + Date.now();
        await fs.writeFile(backupPath, content, 'utf-8');
        
        // 写入空数组
        await fs.writeFile(filePath, '[]', 'utf-8');
        console.log(`${fileName} 已修复并备份`);
      }
    } catch (error) {
      console.error(`检查文件 ${fileName} 时出错:`, error);
    }
  }
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    show: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false,
    },
  });

  // 开发环境加载开发服务器，生产环境加载打包后的文件
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    const indexPath = path.join(__dirname, '../dist/index.html');
    mainWindow.loadFile(indexPath).catch(err => {
      console.error('加载页面失败:', err);
      logger.error('页面加载失败', { 
        path: indexPath,
        error: err.message 
      });
    });
  }

  // 监听页面加载失败
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('页面加载失败:', errorCode, errorDescription);
    logger.error('页面加载失败', { errorCode, errorDescription });
  });

  return mainWindow;
}

// IPC 处理器：写入文件
ipcMain.handle('write-file', async (event, fileName, data) => {
  const fsSync = require('fs');
  let tempFilePath = null;
  
  // 重试逻辑
  const maxRetries = 3;
  let lastError = null;
  
  for (let retry = 0; retry < maxRetries; retry++) {
    try {
      await ensureDataDir();
      const filePath = path.join(getDataDir(), fileName);
      
      // 验证数据类型
      if (!Array.isArray(data)) {
        data = [data];
      }
      
      // 序列化为JSON（生产环境不格式化，减少体积和时间）
      const jsonString = JSON.stringify(data);
      
      // 先写入临时文件，然后原子性重命名
      tempFilePath = filePath + '.tmp';
      await fs.writeFile(tempFilePath, jsonString, 'utf-8');
      
      // 确保数据写入磁盘
      const fd = fsSync.openSync(tempFilePath, 'r+');
      fsSync.fsyncSync(fd);
      fsSync.closeSync(fd);
      
      // 验证临时文件存在
      await fs.access(tempFilePath);
      
      // 再次确保数据目录存在
      await ensureDataDir();
      
      // 验证数据目录存在
      const dataDir = getDataDir();
      await fs.access(dataDir);
      
      // 原子性重命名
      await fs.rename(tempFilePath, filePath);
      
      return { success: true };
    } catch (error) {
      lastError = error;
      
      // 清理临时文件
      if (tempFilePath) {
        try {
          await fs.unlink(tempFilePath);
        } catch (unlinkError) {
          // 忽略删除失败
        }
      }
      
      // 如果不是最后一次重试，等待后重试
      if (retry < maxRetries - 1) {
        console.log(`写入文件失败，正在重试 (${retry + 1}/${maxRetries}): ${fileName}`);
        await new Promise(resolve => setTimeout(resolve, 100 * (retry + 1)));
        continue;
      }
    }
  }
  
  // 所有重试都失败
  await logger.error(`写入文件失败: ${fileName}`, { error: lastError.message });
  return { success: false, error: lastError.message };
});

// IPC 处理器：读取文件
ipcMain.handle('read-file', async (event, fileName) => {
  try {
    const filePath = path.join(getDataDir(), fileName);
    const data = await fs.readFile(filePath, 'utf-8');
    
    // 验证和解析JSON
    const trimmedData = data.trim();
    
    // 如果文件为空或只有空白字符，返回空数组
    if (!trimmedData) {
      console.log(`文件 ${fileName} 为空，返回空数组`);
      return { success: true, data: [] };
    }
    
    // 尝试解析JSON
    try {
      const parsedData = JSON.parse(trimmedData);
      return { success: true, data: parsedData };
    } catch (parseError) {
      // JSON解析失败，记录错误并返回空数组
      console.error(`JSON解析失败 (${fileName}):`, parseError.message);
      console.error(`文件内容前100字符: ${trimmedData.substring(0, 100)}`);
      
      // 返回空数组而不是错误，避免阻塞应用
      return { success: true, data: [] };
    }
  } catch (error) {
    if (error.code === 'ENOENT') {
      // 文件不存在，返回空数组
      return { success: true, data: [] };
    }
    console.error('读取文件失败:', error);
    return { success: false, error: error.message };
  }
});

// IPC 处理器：检查文件是否存在
ipcMain.handle('file-exists', async (event, fileName) => {
  try {
    const filePath = path.join(getDataDir(), fileName);
    await fs.access(filePath);
    return { success: true, exists: true };
  } catch (error) {
    return { success: true, exists: false };
  }
});

// IPC 处理器：删除文件
ipcMain.handle('delete-file', async (event, fileName) => {
  try {
    const filePath = path.join(getDataDir(), fileName);
    
    // 先检查文件是否存在
    try {
      await fs.access(filePath);
    } catch {
      // 文件不存在，视为成功
      return { success: true, message: 'File does not exist' };
    }
    
    await fs.unlink(filePath);
    return { success: true };
  } catch (error) {
    console.error('删除文件失败:', error);
    return { success: false, error: error.message };
  }
});

// IPC 处理器：列出所有文件
ipcMain.handle('list-files', async () => {
  try {
    await ensureDataDir();
    const files = await fs.readdir(getDataDir());
    return { success: true, files };
  } catch (error) {
    console.error('列出文件失败:', error);
    return { success: false, error: error.message };
  }
});

// IPC 处理器：获取应用路径
ipcMain.handle('get-app-path', () => {
  return { 
    success: true, 
    userData: app.getPath('userData'),
    dataDir: getDataDir() 
  };
});

// IPC 处理器：获取日志
ipcMain.handle('get-logs', async (event, limit) => {
  try {
    const logs = await logger.getLogs(limit || 100);
    return { success: true, logs };
  } catch (error) {
    await logger.error('获取日志失败', { error: error.message });
    return { success: false, error: error.message };
  }
});

// IPC 处理器：获取日志文件列表
ipcMain.handle('get-log-files', async () => {
  try {
    const files = await logger.getLogFiles();
    return { success: true, files };
  } catch (error) {
    await logger.error('获取日志文件列表失败', { error: error.message });
    return { success: false, error: error.message };
  }
});

// IPC 处理器：获取日志目录路径
ipcMain.handle('get-log-dir', () => {
  return { success: true, logDir: logger.getLogDir() };
});

// IPC 处理器：写入日志（从渲染进程）
ipcMain.handle('write-log', async (event, level, message, data) => {
  try {
    await logger[level.toLowerCase()](message, data);
    return { success: true };
  } catch (error) {
    console.error('写入日志失败:', error);
    return { success: false, error: error.message };
  }
});

// IPC 处理器：重新加载页面（完全重新加载）
ipcMain.handle('reload-app', async (event) => {
  try {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (window) {
      await logger.info('应用重新加载请求', { source: 'renderer' });
      
      // 等待文件系统操作完成
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // 完全重新加载 HTML 文件
      if (process.env.NODE_ENV === 'development') {
        await window.loadURL('http://localhost:5173');
      } else {
        const indexPath = path.join(__dirname, '../dist/index.html');
        await window.loadFile(indexPath);
      }
      
      await logger.info('应用重新加载完成');
    }
    return { success: true };
  } catch (error) {
    console.error('重新加载应用失败:', error);
    await logger.error('重新加载应用失败', { error: error.message, stack: error.stack });
    return { success: false, error: error.message };
  }
});

app.whenReady().then(async () => {
  try {
    // 初始化日志系统
    try {
      await logger.init();
      await logger.info('应用启动');
    } catch (error) {
      console.error('日志系统初始化失败:', error);
    }
    
    // 确保数据目录存在
    try {
      await ensureDataDir();
    } catch (error) {
      console.error('数据目录初始化失败:', error);
    }
    
    // 清理临时文件
    try {
      await cleanupTempFiles();
    } catch (error) {
      console.error('清理临时文件失败:', error);
    }
    
    // 启动时检查并修复损坏的文件
    try {
      await repairCorruptedFiles();
    } catch (error) {
      console.error('数据文件检查失败:', error);
    }
    
    // 创建应用窗口
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  } catch (error) {
    console.error('应用启动失败:', error);
    // 即使出错也尝试创建窗口
    try {
      createWindow();
    } catch (windowError) {
      console.error('窗口创建失败:', windowError);
    }
  }
}).catch(error => {
  console.error('app.whenReady() 失败:', error);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

