import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingState {
  // 积分设置
  scoreButtons: number[]; // 快捷加减分按钮
  requireScoreReason: boolean; // 是否必填加减分原因
  requireScoreModal: boolean; // 修改积分是否需要弹窗填写备注
  
  // 学生标签设置
  defaultStudentTags: string[]; // 默认学生标签选项
  
  // 考勤扣分设置
  enableAttendanceScore: boolean; // 是否启用考勤自动扣分
  lateScorePenalty: number; // 迟到扣分
  absentScorePenalty: number; // 缺席扣分
  
  // 主题设置
  theme: 'light' | 'dark';
  primaryColor: string;
  
  // 显示设置
  showAvatar: boolean;
  showStudentNo: boolean;
  
  // Actions
  setScoreButtons: (buttons: number[]) => void;
  setRequireScoreReason: (require: boolean) => void;
  setRequireScoreModal: (require: boolean) => void;
  setDefaultStudentTags: (tags: string[]) => void;
  setEnableAttendanceScore: (enable: boolean) => void;
  setLateScorePenalty: (score: number) => void;
  setAbsentScorePenalty: (score: number) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setPrimaryColor: (color: string) => void;
  setShowAvatar: (show: boolean) => void;
  setShowStudentNo: (show: boolean) => void;
}

export const useSettingStore = create<SettingState>()(
  persist(
    (set) => ({
      // 默认值
      scoreButtons: [1, -1, 5, -5, 10, -10],
      requireScoreReason: false,
      requireScoreModal: false,
      defaultStudentTags: ['班长', '课代表', '学习委员', '体育委员', '文艺委员', '劳动委员', '团支书', '组长'],
      enableAttendanceScore: false,
      lateScorePenalty: -1,
      absentScorePenalty: -2,
      theme: 'light',
      primaryColor: '#1890ff',
      showAvatar: true,
      showStudentNo: true,
      
      // Actions
      setScoreButtons: (buttons) => set({ scoreButtons: buttons }),
      setRequireScoreReason: (require) => set({ requireScoreReason: require }),
      setRequireScoreModal: (require) => set({ requireScoreModal: require }),
      setDefaultStudentTags: (tags) => set({ defaultStudentTags: tags }),
      setEnableAttendanceScore: (enable) => set({ enableAttendanceScore: enable }),
      setLateScorePenalty: (score) => set({ lateScorePenalty: score }),
      setAbsentScorePenalty: (score) => set({ absentScorePenalty: score }),
      setTheme: (theme) => set({ theme }),
      setPrimaryColor: (color) => set({ primaryColor: color }),
      setShowAvatar: (show) => set({ showAvatar: show }),
      setShowStudentNo: (show) => set({ showStudentNo: show }),
    }),
    {
      name: 'classroom-settings', // localStorage key
    }
  )
);

