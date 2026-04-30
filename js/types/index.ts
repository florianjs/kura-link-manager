// ============================================
// Core Types
// ============================================

export interface Link {
  id: number;
  title: string;
  url: string;
  type: 'link';
  date: number;
  featured?: boolean;
  iconUrl?: string;
  tags?: string[];
  description?: string;
}

export interface Folder {
  id: number;
  title: string;
  type: 'folder';
  parentId?: number | null;
  children: LinkItem[];
  isPrivate?: boolean;
  encryptedChildren?: string; // Base64 encoded encrypted children (when isPrivate is true)
  showOnHomepage?: boolean;
  color?: string;
  date: number;
  featured?: boolean;
}

export type LinkItem = Link | Folder;

// ============================================
// Settings Types
// ============================================

export interface Clock {
  timezone: string;
  label: string;
}

export interface WeatherLocation {
  name: string;
  lat: number;
  lon: number;
  country: string;
}

export type IconSize = 'xxs' | 'xs' | 'small' | 'medium' | 'large';
export type BgType = 'preset' | 'unsplash' | 'video';
export type WeatherUnit = 'celsius' | 'fahrenheit';
export type SectionLayout = 'grid' | 'scroll';
export type CardStyle = 'none' | 'dark' | 'light' | 'glass' | 'auto';
export type UIStyle = 'default' | 'compact';
export type ViewMode = 'grid' | 'tree';
export type Language = 'en' | 'fr';
export type WidgetSize = 'small' | 'medium' | 'large';
export type SectionSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface SectionConfig {
  folderId: number;
  span: SectionSpan; // Deprecated, use colSpan instead
  order: number;
  // New grid properties (12-column/row system)
  colSpan?: number; // 1-12 (default: 4)
  rowSpan?: number; // 1-12 (default: auto)
  colStart?: number; // 1-12 (auto if not set)
  rowStart?: number; // 1+ (auto if not set)
}

export interface Settings {
  iconSize: IconSize;
  showTitles: boolean;
  bgType: BgType;
  bgValue: string;
  bgBlur: number;
  bgBrightness: number;
  showQuotes: boolean;
  showTopSites: boolean;
  lastBgUpdate: number;
  currentImageIndex: number;
  weatherEnabled: boolean;
  ipWidgetEnabled?: boolean;
  timezoneWidgetEnabled?: boolean;
  weatherUnit: WeatherUnit;
  weatherLocation: WeatherLocation | null;
  sectionLayout: SectionLayout;
  cardStyle?: CardStyle;
  cardOpacity?: number; // 20-100, opacity percentage for cards in dark/light mode
  uiStyle?: UIStyle;
  userName?: string;
  clocks?: Clock[];
  language?: Language;
  quickSaveFolderId?: number | null;
  sectionConfigs?: SectionConfig[];
  licenseKey?: string | null;
  isPremium?: boolean;
  fontFamily?: string;
  accentColor?: string;
  videoBgUrl?: string | null;
  videoBgAuthor?: string | null; // Author/photographer of the current video
  videoBgAuthorUrl?: string | null; // Link to the author's profile
  videoBgLastChange?: number; // Timestamp of last video change for hourly rotation
  viewMode?: ViewMode;
  focusMode?: boolean;
  editMode?: boolean; // New: toggle edit mode for layout customization
  editModeLocked?: boolean; // Lock edit mode to prevent accidental edits
  sync?: SyncSettings;
  // Zero-Knowledge Encryption for private folders
  // The password is NEVER stored - only the salt and verification token
  privateEncryptionSalt?: string | null; // Salt for PBKDF2 key derivation
  privateEncryptionVerifier?: string | null; // Encrypted verification token to check password
  /** @deprecated Use zero-knowledge encryption instead */
  privatePassword?: string | null;

  // Custom Unsplash
  customUnsplashCollectionUrl?: string; // URL of the collection
  customUnsplashImages?: UnsplashImage[]; // Cached images from the collection

  // Widget states for floating widgets
  widgetStates?: {
    weather?: { visible: boolean; minimized: boolean };
    quote?: { visible: boolean; minimized: boolean };
    ip?: { visible: boolean; minimized: boolean };
    timezone?: { visible: boolean; minimized: boolean };
  };

  // Widget positions for drag & drop (percentage-based for responsiveness)
  widgetPositions?: {
    [widgetId: string]: { x: number; y: number }; // x, y as percentage (0-100)
  };

  // Widget size (S, M, L)
  widgetSize?: WidgetSize;

  // Widget location (left panel vs header)
  widgetLocation?: 'left' | 'header';

  // Widget order for reordering
  widgetOrder?: string[]; // Array of widget IDs in display order

  // AI Classification (OpenRouter)
  aiClassificationEnabled?: boolean;
  openRouterApiKey?: string | null;
  aiModel?: string;

  // Latest Added section
  showLatestAdded?: boolean;
  latestAddedCount?: number; // default 5
}

export interface SyncSettings {
  provider: 'github' | 'localfile' | 'none';
  githubToken?: string;
  gistId?: string;
  lastSync?: number;
  autoSync?: boolean;
  // Auto-backup settings (Premium)
  autoBackupEnabled?: boolean;
  autoBackupIntervalHours?: number; // Interval in hours (1, 6, 12, 24, etc.)
  lastAutoBackup?: number; // Timestamp of last auto backup
  // Deprecated - keeping for migration
  googleDriveToken?: string;
  googleDriveFileId?: string;
  dropboxToken?: string;
  dropboxPath?: string;
}

// ============================================
// Store Types
// ============================================

export interface Workspace {
  id: string;
  name: string;
  icon: string;
  links: LinkItem[];
}

export interface Store {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  links: LinkItem[]; // Kept for backward compatibility/easy access, but syncs with active workspace
  currentPath: number[];
  isAddingFolder: boolean;
  draggedItemId: number | null;
  settings: Settings;
  searchQuery: string;
  searchResults: LinkItem[];
  privateUnlocked: boolean; // Whether private folders are currently visible
  contextMenu: {
    visible: boolean;
    x: number;
    y: number;
    item: LinkItem | null;
  };
}

// ============================================
// API Types
// ============================================

export interface UnsplashImage {
  url: string;
  author: string;
  profile: string;
}

export interface Quote {
  text: string;
  author: string;
}

export interface QuoteApiResponse {
  content: string;
  author: string;
}

export interface CachedQuote {
  date: string;
  quote: {
    content: string;
    author: string;
  };
}

export interface WeatherData {
  temp: number;
  code: number;
  unit: string;
}

export interface WeatherApiResponse {
  current: {
    temperature_2m: number;
    weather_code: number;
  };
  current_units: {
    temperature_2m: string;
  };
}

export interface GeocodingResult {
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  admin1?: string;
}

export interface GeocodingApiResponse {
  results?: GeocodingResult[];
}

// ============================================
// I18n Types
// ============================================

export interface GreetingTranslations {
  morning: string;
  afternoon: string;
  evening: string;
  hello: string;
}

export interface LinksTranslations {
  devResources: string;
  projects: string;
  frontendProjects: string;
  backendProjects: string;
  mobileApps: string;
  entertainment: string;
  socialMedia: string;
  workTools: string;
  aiTools: string;
  readingList: string;
  finance: string;
  emptyFolder: string;
  singleItem: string;
  veryLongFolderName: string;
  deepNestingTest: string;
  level1: string;
  level2: string;
  shopping: string;
  learning: string;
  cloudHosting: string;
  projectRoadmap: string;
  designSystem: string;
}

export interface ModalsTranslations {
  premium: {
    upgradeToPremium: string;
    unlockPotential: string;
    advancedCustomization: string;
    customFontsEtc: string;
    cloudSync: string;
    syncAcrossDevices: string;
    workspaces: string;
    separateDashboards: string;
    privacyFocus: string;
    focusModeEtc: string;
    getPremiumLicense: string;
    maybeLater: string;
    payOnce: string;
  };
  addLink: {
    addNewLink: string;
    title: string;
    url: string;
    customIconUrl: string;
    showOnHomepage: string;
    sectionWidth: string;
    oneThird: string;
    twoThirds: string;
    full: string;
    color: string;
    cancel: string;
    save: string;
    fillWithAI: string;
    fillingWithAI: string;
    aiNotConfigured: string;
    aiFillError: string;
    folder: string;
    parentFolder: string;
  };
  help: {
    keyboardShortcuts: string;
    addLink: string;
    addFolder: string;
    toggleSettings: string;
    search: string;
    openFolder: string;
    showShortcuts: string;
  };
}

export interface PanelsTranslations {
  settings: {
    settings: string;
    language: string;
    english: string;
    french: string;
    display: string;
    iconSize: string;
    xxs: string;
    xs: string;
    small: string;
    medium: string;
    large: string;
    showTitles: string;
    cardStyle: string;
    dark: string;
    light: string;
    auto: string;
    cardOpacity: string;
    sectionLayout: string;
    grid: string;
    scroll: string;
    background: string;
    backgroundType: string;
    presets: string;
    unsplash: string;
    video: string;
    blur: string;
    brightness: string;
    widgets: string;
    showDailyQuote: string;
    worldClocks: string;
    topSites: string;
    weather: string;
    enableWeather: string;
    unit: string;
    celsius: string;
    fahrenheit: string;
    quickSave: string;
    data: string;
    exportImport: string;
    export: string;
    import: string;
    importBookmarks: string;
    backupSync: string;
    synchronization: string;
    provider: string;
    none: string;
    github: string;
    githubToken: string;
    requiresGistScope: string;
    autoSync: string;
    syncNow: string;
    restore: string;
    lastSynced: string;
    never: string;
    premiumStatus: string;
    status: string;
    free: string;
    licenseKey: string;
    enterKey: string;
    activate: string;
    activateBtn: string;
    getPremium: string;
    privateFolders: string;
    privateFoldersDescription: string;
    zeroKnowledgeTitle: string;
    zeroKnowledgeText: string;
    privatePassword: string;
    setPassword: string;
    save: string;
  };
}

export interface OverlaysTranslations {
  onboarding: {
    howCanICallYou: string;
    yourName: string;
    proTip: string;
    welcomeHey: string;
    niceToMeet: string;
    almostReady: string;
    letsGo: string;
  };
}

export interface LanguageTranslations {
  greeting: GreetingTranslations;
  home: string;
  general: string;
  unknown: string;
  empty: string;
  photoBy: string;
  addFolder: string;
  addLink: string;
  deleteConfirm: string;
  settings: string;
  editFolder: string;
  editLink: string;
  openLink: string;
  openInNewTab: string;
  copyUrl: string;
  moveToFolder: string;
  moveToRoot: string;
  delete: string;
  addToFeatured: string;
  removeFromFeatured: string;
  autoCategorize: string;
  autoCategorizing: string;
  autoCategorizeError: string;
  makePrivate: string;
  makePublic: string;
  unlockPrivate: string;
  lockPrivate: string;
  enterPassword: string;
  incorrectPassword: string;
  noPasswordSet: string;
  passwordSet: string;
  passwordCleared: string;
  passwordSaved: string;
  passwordTooShort: string;
  zeroKnowledgeWarning: string;
  unlockToEncrypt: string;
  encryptionError: string;
  encryptionSetupError: string;
  cannotClearWithEncrypted: string;
  passwordAlreadySet: string;
  legacyPasswordMigration: string;
  zeroKnowledgeInfo: string;
  featured: string;
  welcomeTitle: string;
  welcomeMessage: string;
  searchPlaceholder: string;
  searchResults: string;
  noResults: string;
  newFolder: string;
  confirmImport: string;
  importSuccess: string;
  importError: string;
  exportError: string;
  parseError: string;
  initError: string;
  invalidTimezone: string;
  currentLocation: string;
  noLocationSelected: string;
  search: string;
  searching: string;
  activating: string;
  premiumActivated: string;
  invalidLicenseKey: string;
  confirmImportBookmarks: string;
  bookmarksImportSuccess: string;
  bookmarksImportError: string;
  confirmRestore: string;
  restoreSuccess: string;
  restoreFailed: string;
  syncing: string;
  syncSuccess: string;
  syncFailed: string;
  restoring: string;
  restoreFromGist: string;
  lastAutoBackup: string;
  redirectToPayment: string;
  modals: ModalsTranslations;
  panels: PanelsTranslations;
  overlays: OverlaysTranslations;
  links: LinksTranslations;
}

export interface Translations {
  [lang: string]: LanguageTranslations;
}

// ============================================
// Export / Import Types
// ============================================

export interface ExportData {
  links: LinkItem[];
  exportDate: string;
  version: number;
}

// ============================================
// Browser Extension Types
// ============================================

declare global {
  interface Window {
    weatherInterval?: ReturnType<typeof setInterval>;
  }

  // For Firefox browser API
  const browser: typeof chrome | undefined;
}

export {};
