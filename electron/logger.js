const fs = require('fs').promises;
const path = require('path');
const { app } = require('electron');

class Logger {
  constructor() {
    this.logDir = null; // 延迟初始化，等待app ready
    this.currentLogFile = null;
    this.maxLogFiles = 7; // 保留最近7天的日志
    this.maxLogSize = 10 * 1024 * 1024; // 单个日志文件最大10MB
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;
    
    try {
      // 初始化日志目录路径（确保app已经ready）
      if (!this.logDir) {
        this.logDir = path.join(app.getPath('userData'), 'logs');
      }
      
      // 创建日志目录
      await fs.mkdir(this.logDir, { recursive: true });
      
      // 设置当前日志文件
      const today = new Date().toISOString().split('T')[0];
      this.currentLogFile = path.join(this.logDir, `app-${today}.log`);
      
      // 清理旧日志
      await this.cleanOldLogs();
      
      // ⚠️ 关键：在调用 info() 之前先标记为已初始化，避免循环调用
      this.initialized = true;
      
      // 写入启动日志
      await this.info('应用启动', { 
        version: app.getVersion(),
        platform: process.platform,
        arch: process.arch,
        electronVersion: process.versions.electron,
        nodeVersion: process.versions.node,
      });
    } catch (error) {
      console.error('日志系统初始化失败:', error);
      this.initialized = false; // 确保失败后可以重试
      throw error;
    }
  }

  async write(level, message, data = null) {
    const timestamp = new Date().toISOString();
    
    // 生产环境：只记录ERROR级别到控制台，不写文件
    if (process.env.NODE_ENV !== 'development') {
      if (level === 'ERROR') {
        console.error(`[${timestamp}] [${level}] ${message}`, data || '');
      }
      return; // 不写入文件
    }
    
    // 开发环境：正常写入日志文件
    if (!this.initialized) {
      await this.init();
    }

    const logEntry = {
      timestamp,
      level,
      message,
      data,
    };

    const logLine = JSON.stringify(logEntry) + '\n';

    try {
      // 检查文件大小（仅开发环境）
      try {
        const stats = await fs.stat(this.currentLogFile);
        if (stats.size > this.maxLogSize) {
          // 文件太大，创建新文件
          const timestamp = Date.now();
          this.currentLogFile = path.join(
            this.logDir, 
            `app-${new Date().toISOString().split('T')[0]}-${timestamp}.log`
          );
        }
      } catch (err) {
        // 文件不存在，继续写入
      }

      // 写入日志
      await fs.appendFile(this.currentLogFile, logLine, 'utf-8');
      
      // 同时输出到控制台
      const consoleMessage = `[${timestamp}] [${level}] ${message}`;
      if (data) {
        console.log(consoleMessage, data);
      } else {
        console.log(consoleMessage);
      }
    } catch (error) {
      console.error('写入日志失败:', error);
    }
  }

  async info(message, data = null) {
    await this.write('INFO', message, data);
  }

  async warn(message, data = null) {
    await this.write('WARN', message, data);
  }

  async error(message, data = null) {
    await this.write('ERROR', message, data);
  }

  async debug(message, data = null) {
    await this.write('DEBUG', message, data);
  }

  async cleanOldLogs() {
    try {
      const files = await fs.readdir(this.logDir);
      const logFiles = files
        .filter(file => file.startsWith('app-') && file.endsWith('.log'))
        .map(file => ({
          name: file,
          path: path.join(this.logDir, file),
        }));

      // 按修改时间排序
      const filesWithStats = await Promise.all(
        logFiles.map(async file => {
          const stats = await fs.stat(file.path);
          return { ...file, mtime: stats.mtime };
        })
      );

      filesWithStats.sort((a, b) => b.mtime - a.mtime);

      // 删除超过保留数量的旧日志
      const filesToDelete = filesWithStats.slice(this.maxLogFiles);
      for (const file of filesToDelete) {
        await fs.unlink(file.path);
        console.log(`已删除旧日志: ${file.name}`);
      }
    } catch (error) {
      console.error('清理旧日志失败:', error);
    }
  }

  async getLogs(limit = 100) {
    try {
      const content = await fs.readFile(this.currentLogFile, 'utf-8');
      const lines = content.trim().split('\n');
      const logs = lines
        .slice(-limit)
        .map(line => {
          try {
            return JSON.parse(line);
          } catch {
            return null;
          }
        })
        .filter(log => log !== null);
      
      return logs;
    } catch (error) {
      console.error('读取日志失败:', error);
      return [];
    }
  }

  async getLogFiles() {
    try {
      const files = await fs.readdir(this.logDir);
      const logFiles = files
        .filter(file => file.startsWith('app-') && file.endsWith('.log'))
        .map(file => ({
          name: file,
          path: path.join(this.logDir, file),
        }));

      const filesWithStats = await Promise.all(
        logFiles.map(async file => {
          const stats = await fs.stat(file.path);
          return {
            name: file.name,
            path: file.path,
            size: stats.size,
            mtime: stats.mtime,
          };
        })
      );

      filesWithStats.sort((a, b) => b.mtime - a.mtime);
      return filesWithStats;
    } catch (error) {
      console.error('获取日志文件列表失败:', error);
      return [];
    }
  }

  getLogDir() {
    // 如果logDir还未初始化，先初始化它
    if (!this.logDir) {
      this.logDir = path.join(app.getPath('userData'), 'logs');
    }
    return this.logDir;
  }
}

// 导出单例
const logger = new Logger();
module.exports = logger;

