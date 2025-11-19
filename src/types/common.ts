// 通用类型定义

// 点名记录
export interface CallRecord {
  id: string;
  studentIds: string[];
  type: 'single' | 'multiple' | 'group';
  createdAt: Date;
}

// 班级信息
export interface Class {
  id: string;
  name: string;
  grade?: string;
  subject?: string;
  teacherId?: string;
  semester: string;
  createdAt: Date;
}

// 备份数据结构
export interface BackupData {
  students: any[];
  scoreRecords: any[];
  groups: any[];
  attendances: any[];
  callRecords: any[];
  classes: any[];
  version: string;
  exportedAt: string;
}

