import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Class } from '../types/common';

interface ClassState {
  currentClassId: string | null;
  classes: Class[];
  
  setCurrentClass: (classId: string) => void;
  getCurrentClass: () => Class | null;
  addClass: (classData: Omit<Class, 'id' | 'createdAt'>) => Class;
  updateClass: (classId: string, updates: Partial<Omit<Class, 'id' | 'createdAt'>>) => void;
  deleteClass: (classId: string) => void;
  initializeDefaultClass: () => void;
}

// 生成简单的UUID
const generateId = () => `class_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

export const useClassStore = create<ClassState>()(
  persist(
    (set, get) => ({
      currentClassId: null,
      classes: [],
      
      setCurrentClass: (classId: string) => {
        set({ currentClassId: classId });
      },
      
      getCurrentClass: () => {
        const { currentClassId, classes } = get();
        return classes.find(c => c.id === currentClassId) || null;
      },
      
      addClass: (classData) => {
        const newClass: Class = {
          ...classData,
          id: generateId(),
          createdAt: new Date(),
        };
        
        set((state) => ({
          classes: [...state.classes, newClass],
          // 如果是第一个班级，自动设为当前班级
          currentClassId: state.classes.length === 0 ? newClass.id : state.currentClassId,
        }));
        
        return newClass;
      },
      
      updateClass: (classId, updates) => {
        set((state) => ({
          classes: state.classes.map(c => 
            c.id === classId ? { ...c, ...updates } : c
          ),
        }));
      },
      
      deleteClass: (classId) => {
        set((state) => {
          const remainingClasses = state.classes.filter(c => c.id !== classId);
          
          // 如果删除的是当前班级，切换到第一个可用班级
          let newCurrentClassId = state.currentClassId;
          if (state.currentClassId === classId) {
            newCurrentClassId = remainingClasses.length > 0 ? remainingClasses[0].id : null;
          }
          
          return {
            classes: remainingClasses,
            currentClassId: newCurrentClassId,
          };
        });
      },
      
      initializeDefaultClass: () => {
        const { classes } = get();
        
        // 如果没有任何班级，创建一个默认班级
        if (classes.length === 0) {
          const defaultClass: Class = {
            id: generateId(),
            name: '默认班级',
            semester: new Date().getFullYear() + '学年',
            createdAt: new Date(),
          };
          
          set({
            classes: [defaultClass],
            currentClassId: defaultClass.id,
          });
        } else if (!get().currentClassId) {
          // 如果有班级但没有设置当前班级，设置第一个为当前班级
          set({ currentClassId: classes[0].id });
        }
      },
    }),
    {
      name: 'class-storage',
      version: 1,
    }
  )
);

