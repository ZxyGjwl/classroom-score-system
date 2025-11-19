import { create } from 'zustand';
import { Group } from '../types/group';
import { groupService } from '../services/groupService';

interface GroupState {
  groups: Group[];
  loading: boolean;
  selectedGroupId: string | null;
  
  // Actions
  loadGroups: () => Promise<void>;
  addGroup: (group: Group) => void;
  updateGroup: (id: string, updates: Partial<Group>) => void;
  deleteGroup: (id: string) => void;
  setSelectedGroupId: (id: string | null) => void;
  refreshGroups: () => Promise<void>;
}

export const useGroupStore = create<GroupState>((set, get) => ({
  groups: [],
  loading: false,
  selectedGroupId: null,
  
  loadGroups: async () => {
    set({ loading: true });
    try {
      const groups = await groupService.getAllGroups();
      set({ groups, loading: false });
    } catch (error) {
      set({ loading: false });
    }
  },
  
  addGroup: (group) => {
    set(state => ({
      groups: [...state.groups, group]
    }));
  },
  
  updateGroup: (id, updates) => {
    set(state => ({
      groups: state.groups.map(g => 
        g.id === id ? { ...g, ...updates } : g
      )
    }));
  },
  
  deleteGroup: (id) => {
    set(state => ({
      groups: state.groups.filter(g => g.id !== id),
      selectedGroupId: state.selectedGroupId === id ? null : state.selectedGroupId
    }));
  },
  
  setSelectedGroupId: (id) => {
    set({ selectedGroupId: id });
  },
  
  refreshGroups: async () => {
    await get().loadGroups();
  },
}));

