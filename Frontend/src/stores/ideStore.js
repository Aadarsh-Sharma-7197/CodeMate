import { create } from "zustand";

export const useIdeStore = create((set) => ({
  activeFileId: null,
  openTabIds: [],
  activeSidebarTab: "files",
  isSidebarOpen: typeof window !== "undefined" ? window.innerWidth >= 768 : true,
  bottomTab: "output",
  isBottomOpen: true,
  isFullscreen: false,
  connectionStatus: "connecting",
  syncStatus: "synchronized",
  stdin: "",
  lastExecution: null,
  cursorPosition: { line: 1, column: 1 },
  unreadChatCount: 0,

  setActiveFile: (fileId) =>
    set((state) => ({
      activeFileId: fileId,
      openTabIds:
        fileId && !state.openTabIds.includes(fileId)
          ? [...state.openTabIds, fileId]
          : state.openTabIds,
    })),

  closeTab: (fileId) =>
    set((state) => {
      const nextTabs = state.openTabIds.filter((id) => id !== fileId);
      const nextActive =
        state.activeFileId === fileId
          ? nextTabs[nextTabs.length - 1] || null
          : state.activeFileId;
      return { openTabIds: nextTabs, activeFileId: nextActive };
    }),

  setActiveSidebarTab: (tab) =>
    set((state) => ({
      activeSidebarTab: tab,
      isSidebarOpen: state.activeSidebarTab === tab ? !state.isSidebarOpen : true,
      unreadChatCount: tab === "chat" ? 0 : state.unreadChatCount,
    })),

  setBottomTab: (tab) => set({ bottomTab: tab, isBottomOpen: true }),
  toggleBottomPanel: () => set((state) => ({ isBottomOpen: !state.isBottomOpen })),
  toggleFullscreen: () => set((state) => ({ isFullscreen: !state.isFullscreen })),
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setStdin: (stdin) => set({ stdin }),
  setLastExecution: (lastExecution) => set({ lastExecution }),
  setCursorPosition: (cursorPosition) => set({ cursorPosition }),
  incrementUnreadChat: () =>
    set((state) => ({
      unreadChatCount:
        state.activeSidebarTab === "chat" && state.isSidebarOpen
          ? 0
          : state.unreadChatCount + 1,
    })),
  resetIde: () =>
    set({
      activeFileId: null,
      openTabIds: [],
      activeSidebarTab: "files",
      isSidebarOpen: typeof window !== "undefined" ? window.innerWidth >= 768 : true,
      bottomTab: "output",
      isBottomOpen: true,
      isFullscreen: false,
      connectionStatus: "connecting",
      syncStatus: "synchronized",
      stdin: "",
      lastExecution: null,
      cursorPosition: { line: 1, column: 1 },
      unreadChatCount: 0,
    }),
}));
