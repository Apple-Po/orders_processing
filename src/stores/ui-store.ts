import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface UIState {
  // Navigation
  currentPage: string;
  previousPage: string | null;
  navigationHistory: string[];
  
  // Modal states
  modals: {
    settings: boolean;
    dataUpload: boolean;
    orderProcessing: boolean;
    confirmation: boolean;
    error: boolean;
  };
  
  // Loading states
  globalLoading: boolean;
  pageLoading: boolean;
  actionLoading: Record<string, boolean>;
  
  // Notifications
  notifications: Array<{
    id: string;
    type: 'success' | 'error' | 'warning' | 'info';
    title: string;
    message: string;
    timestamp: Date;
    read: boolean;
  }>;
  
  // UI preferences
  sidebarCollapsed: boolean;
  theme: 'light' | 'dark';
  compactMode: boolean;
  
  // Table states
  tableStates: Record<string, {
    sortBy: string | null;
    sortOrder: 'asc' | 'desc';
    pageSize: number;
    currentPage: number;
    filters: Record<string, any>;
  }>;
  
  // Form states
  formStates: Record<string, {
    isValid: boolean;
    isDirty: boolean;
    errors: Record<string, string>;
  }>;
  
  // Actions
  // Navigation
  setCurrentPage: (page: string) => void;
  navigateBack: () => void;
  clearNavigationHistory: () => void;
  
  // Modal actions
  openModal: (modal: keyof UIState['modals']) => void;
  closeModal: (modal: keyof UIState['modals']) => void;
  closeAllModals: () => void;
  
  // Loading actions
  setGlobalLoading: (loading: boolean) => void;
  setPageLoading: (loading: boolean) => void;
  setActionLoading: (action: string, loading: boolean) => void;
  clearAllLoading: () => void;
  
  // Notification actions
  addNotification: (notification: Omit<UIState['notifications'][0], 'id' | 'timestamp' | 'read'>) => void;
  markNotificationRead: (id: string) => void;
  removeNotification: (id: string) => void;
  clearNotifications: () => void;
  
  // UI preference actions
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setCompactMode: (compact: boolean) => void;
  
  // Table actions
  setTableState: (tableId: string, state: Partial<UIState['tableStates'][string]>) => void;
  resetTableState: (tableId: string) => void;
  
  // Form actions
  setFormState: (formId: string, state: Partial<UIState['formStates'][string]>) => void;
  resetFormState: (formId: string) => void;
  
  // General actions
  reset: () => void;
}

const initialState = {
  currentPage: 'dashboard',
  previousPage: null,
  navigationHistory: [],
  modals: {
    settings: false,
    dataUpload: false,
    orderProcessing: false,
    confirmation: false,
    error: false
  },
  globalLoading: false,
  pageLoading: false,
  actionLoading: {},
  notifications: [],
  sidebarCollapsed: false,
  theme: 'dark' as const,
  compactMode: false,
  tableStates: {},
  formStates: {}
};

export const useUIStore = create<UIState>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // Navigation actions
      setCurrentPage: (page: string) => {
        const currentPage = get().currentPage;
        const history = get().navigationHistory;
        
        set({
          previousPage: currentPage,
          currentPage: page,
          navigationHistory: [...history, page].slice(-10) // Keep last 10 pages
        });
      },

      navigateBack: () => {
        const previousPage = get().previousPage;
        if (previousPage) {
          get().setCurrentPage(previousPage);
        }
      },

      clearNavigationHistory: () => {
        set({
          navigationHistory: [],
          previousPage: null
        });
      },

      // Modal actions
      openModal: (modal: keyof UIState['modals']) => {
        set((state) => ({
          modals: {
            ...state.modals,
            [modal]: true
          }
        }));
      },

      closeModal: (modal: keyof UIState['modals']) => {
        set((state) => ({
          modals: {
            ...state.modals,
            [modal]: false
          }
        }));
      },

      closeAllModals: () => {
        set({
          modals: {
            settings: false,
            dataUpload: false,
            orderProcessing: false,
            confirmation: false,
            error: false
          }
        });
      },

      // Loading actions
      setGlobalLoading: (loading: boolean) => {
        set({ globalLoading: loading });
      },

      setPageLoading: (loading: boolean) => {
        set({ pageLoading: loading });
      },

      setActionLoading: (action: string, loading: boolean) => {
        set((state) => ({
          actionLoading: {
            ...state.actionLoading,
            [action]: loading
          }
        }));
      },

      clearAllLoading: () => {
        set({
          globalLoading: false,
          pageLoading: false,
          actionLoading: {}
        });
      },

      // Notification actions
      addNotification: (notification) => {
        const id = Date.now().toString();
        const newNotification = {
          ...notification,
          id,
          timestamp: new Date(),
          read: false
        };
        
        set((state) => ({
          notifications: [newNotification, ...state.notifications].slice(0, 50) // Keep last 50
        }));
      },

      markNotificationRead: (id: string) => {
        set((state) => ({
          notifications: state.notifications.map(notification =>
            notification.id === id 
              ? { ...notification, read: true }
              : notification
          )
        }));
      },

      removeNotification: (id: string) => {
        set((state) => ({
          notifications: state.notifications.filter(notification => notification.id !== id)
        }));
      },

      clearNotifications: () => {
        set({ notifications: [] });
      },

      // UI preference actions
      toggleSidebar: () => {
        set((state) => ({
          sidebarCollapsed: !state.sidebarCollapsed
        }));
      },

      setSidebarCollapsed: (collapsed: boolean) => {
        set({ sidebarCollapsed: collapsed });
      },

      setTheme: (theme: 'light' | 'dark') => {
        set({ theme });
      },

      setCompactMode: (compact: boolean) => {
        set({ compactMode: compact });
      },

      // Table actions
      setTableState: (tableId: string, state: Partial<UIState['tableStates'][string]>) => {
        set((currentState) => {
          const currentTableState = currentState.tableStates[tableId] || {
            sortBy: null,
            sortOrder: 'asc',
            pageSize: 10,
            currentPage: 1,
            filters: {}
          };
          
          return {
            tableStates: {
              ...currentState.tableStates,
              [tableId]: {
                ...currentTableState,
                ...state
              }
            }
          };
        });
      },

      resetTableState: (tableId: string) => {
        set((state) => ({
          tableStates: {
            ...state.tableStates,
            [tableId]: {
              sortBy: null,
              sortOrder: 'asc',
              pageSize: 10,
              currentPage: 1,
              filters: {}
            }
          }
        }));
      },

      // Form actions
      setFormState: (formId: string, state: Partial<UIState['formStates'][string]>) => {
        set((currentState) => {
          const currentFormState = currentState.formStates[formId] || {
            isValid: true,
            isDirty: false,
            errors: {}
          };
          
          return {
            formStates: {
              ...currentState.formStates,
              [formId]: {
                ...currentFormState,
                ...state
              }
            }
          };
        });
      },

      resetFormState: (formId: string) => {
        set((state) => ({
          formStates: {
            ...state.formStates,
            [formId]: {
              isValid: true,
              isDirty: false,
              errors: {}
            }
          }
        }));
      },

      // Reset all state
      reset: () => {
        set(initialState);
      }
    }),
    {
      name: 'ui-store',
      partialize: (state: UIState) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        theme: state.theme,
        compactMode: state.compactMode,
        tableStates: state.tableStates
      })
    }
  )
); 