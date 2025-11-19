// 积分记录类型定义
export interface ScoreRecord {
  id: string;
  studentId: string;
  groupId?: string;
  score: number;
  reason: string;
  type: 'personal' | 'group';
  operatorId: string;
  createdAt: Date;
}

export interface ScoreOperation {
  studentId?: string;
  groupId?: string;
  score: number;
  reason: string;
  type: 'personal' | 'group';
}

