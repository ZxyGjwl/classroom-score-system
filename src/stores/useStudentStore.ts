import { create } from 'zustand';
import { Student } from '../types/student';
import { studentService } from '../services/studentService';

interface StudentState {
  students: Student[];
  loading: boolean;
  selectedIds: string[];
  
  // Actions
  loadStudents: () => Promise<void>;
  addStudent: (student: Student) => void;
  updateStudent: (id: string, updates: Partial<Student>) => void;
  deleteStudent: (id: string) => void;
  setSelectedIds: (ids: string[]) => void;
  toggleSelect: (id: string) => void;
  clearSelection: () => void;
  refreshStudents: () => Promise<void>;
}

export const useStudentStore = create<StudentState>((set, get) => ({
  students: [],
  loading: false,
  selectedIds: [],
  
  loadStudents: async () => {
    set({ loading: true });
    try {
      const students = await studentService.getAllStudents();
      set({ students, loading: false });
    } catch (error) {
      set({ loading: false });
    }
  },
  
  addStudent: (student) => {
    set(state => ({
      students: [...state.students, student]
    }));
  },
  
  updateStudent: (id, updates) => {
    set(state => ({
      students: state.students.map(s => 
        s.id === id ? { ...s, ...updates } : s
      )
    }));
  },
  
  deleteStudent: (id) => {
    set(state => ({
      students: state.students.filter(s => s.id !== id),
      selectedIds: state.selectedIds.filter(sid => sid !== id)
    }));
  },
  
  setSelectedIds: (ids) => {
    set({ selectedIds: ids });
  },
  
  toggleSelect: (id) => {
    set(state => ({
      selectedIds: state.selectedIds.includes(id)
        ? state.selectedIds.filter(sid => sid !== id)
        : [...state.selectedIds, id]
    }));
  },
  
  clearSelection: () => {
    set({ selectedIds: [] });
  },
  
  refreshStudents: async () => {
    await get().loadStudents();
  },
}));

