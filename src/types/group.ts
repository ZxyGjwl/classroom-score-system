// 小组类型定义
export interface Group {
  id: string;
  name: string;
  color?: string;
  slogan?: string;
  leaderId?: string;
  memberIds: string[];
  currentScore: number;
  independentScore: boolean; // 是否独立计算积分（不从组员积分计算）
  createdAt: Date;
}

export interface GroupFormData {
  name: string;
  color?: string;
  slogan?: string;
  leaderId?: string;
}

