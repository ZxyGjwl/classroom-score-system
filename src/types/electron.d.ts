export interface ElectronAPI {
  // 文件操作
  writeFile: (fileName: string, data: any) => Promise<{ success: boolean; error?: string }>;
  readFile: (fileName: string) => Promise<{ success: boolean; data?: any; error?: string }>;
  fileExists: (fileName: string) => Promise<{ success: boolean; exists: boolean }>;
  deleteFile: (fileName: string) => Promise<{ success: boolean; error?: string }>;
  listFiles: () => Promise<{ success: boolean; files?: string[]; error?: string }>;
  
  // 应用路径
  getAppPath: () => Promise<{ success: boolean; userData: string; dataDir: string }>;
  
  // 日志相关
  getLogs: (limit?: number) => Promise<{ success: boolean; logs?: any[]; error?: string }>;
  getLogFiles: () => Promise<{ success: boolean; files?: any[]; error?: string }>;
  getLogDir: () => Promise<{ success: boolean; logDir?: string }>;
  writeLog: (level: string, message: string, data?: any) => Promise<{ success: boolean; error?: string }>;
  
  // 应用控制
  reloadApp: () => Promise<{ success: boolean; error?: string }>;
  
  // 环境标识
  isElectron: boolean;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};

