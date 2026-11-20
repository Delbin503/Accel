/* Hand-kept: how the icons Accel uses are grouped, and what they mean in Accel.
   The list of icons and their usage counts is generated (iconInventory.ts,
   `npm run icons:inventory`). An icon in the inventory but in no group below shows
   under "Not grouped yet" on the Foundations / Icons → Library page — add it here. */

export interface IconGroup {
  title: string;
  description: string;
  /** Lucide's current names. */
  icons: string[];
}

export const ICON_GROUPS: IconGroup[] = [
  {
    title: "Navigation & layout",
    description: "Moving between and around pages, opening panels, arranging views.",
    icons: [
      "ChevronDown", "ChevronUp", "ChevronLeft", "ChevronRight",
      "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "ArrowUpDown", "ArrowUpRight",
      "CornerDownLeft", "ExternalLink", "TriangleRight",
      "Ellipsis", "EllipsisVertical", "GripVertical", "Expand", "Maximize2",
      "LayoutDashboard", "LayoutGrid", "LayoutTemplate", "PanelLeft", "PanelRightOpen", "PanelRightClose", "PanelsTopLeft",
      "List", "Layers", "Command", "Hash",
    ],
  },
  {
    title: "Actions & editing",
    description: "Buttons and menu items that change, find or move things.",
    icons: [
      "Plus", "Minus", "X", "Check", "CheckCheck",
      "Pencil", "Pen", "PenLine", "Trash2", "Eraser", "Crop",
      "Copy", "CopyCheck", "Save", "Download", "Upload", "CloudUpload", "Share2", "Send", "Printer",
      "Search", "SearchX", "Funnel", "SlidersHorizontal",
      "RefreshCw", "RotateCcw", "RotateCw", "Undo2",
      "ZoomIn", "ZoomOut", "Paperclip", "Pin", "PinOff", "Tag", "Link2", "Unlink",
      "MousePointer2", "MousePointerClick",
    ],
  },
  {
    title: "Status & feedback",
    description: "Alerts, states, progress and recognition. Pair with a tone colour; never rely on the icon alone.",
    icons: [
      "TriangleAlert", "CircleAlert", "Info", "CircleCheck", "CircleX", "CircleQuestionMark", "CircleMinus", "Ban",
      "LoaderCircle", "CircleDashed", "CircleDot", "Circle", "Square", "SquareCheckBig",
      "Bell", "BellRing", "MessageSquare", "FlagTriangleRight",
      "ListChecks", "ClipboardCheck", "ClipboardList",
      "Star", "Award", "Trophy", "Crown", "PartyPopper",
    ],
  },
  {
    title: "Security & access",
    description: "Permissions, sign-in, identity checks and visibility.",
    icons: [
      "Shield", "ShieldAlert", "ShieldCheck", "ShieldOff", "ShieldX",
      "Lock", "LockKeyhole", "Key", "KeyRound", "FingerprintPattern", "ScanFace", "DoorOpen",
      "LogIn", "LogOut", "Eye", "EyeOff",
    ],
  },
  {
    title: "People",
    description: "Users, roles and teams.",
    icons: ["User", "UserRound", "CircleUser", "UserPlus", "UserCog", "Users"],
  },
  {
    title: "Cameras, devices & network",
    description: "Cameras, NVRs, servers, connectivity and device health.",
    icons: [
      "Cctv", "Camera", "Video", "VideoOff", "Monitor", "Smartphone",
      "HardDrive", "Server", "Database", "Cpu", "MemoryStick",
      "Cable", "Network", "Wifi", "WifiOff", "Radio", "Radar", "Webhook", "Cloud",
      "Power", "Gauge", "HeartPulse", "Activity", "Scan", "ScanLine",
    ],
  },
  {
    title: "Detection & AI",
    description: "What models detect, AI features, training and deployment.",
    icons: [
      "Sparkles", "WandSparkles", "Brain", "Crosshair", "Target", "LocateFixed",
      "Car", "Package", "Box", "Boxes", "Shapes",
      "Zap", "FlaskConical", "Dumbbell", "Rocket", "GitMerge",
    ],
  },
  {
    title: "Media & playback",
    description: "Recordings, clips, snapshots and player controls.",
    icons: ["Play", "Pause", "CirclePlay", "SkipBack", "SkipForward", "Volume2", "VolumeX", "Film", "FilePlay", "Image", "ImageDown"],
  },
  {
    title: "Places & maps",
    description: "Sites, areas, locations and floor plans.",
    icons: ["MapPin", "MapPinned", "Map", "Building2", "Globe", "Earth"],
  },
  {
    title: "Time & scheduling",
    description: "Times, dates, schedules and history.",
    icons: ["Clock", "Calendar", "CalendarDays", "CalendarClock", "History", "Timer"],
  },
  {
    title: "Data, files & reports",
    description: "Charts, trends, documents, logs and exports.",
    icons: [
      "ChartColumn", "ChartLine", "TrendingUp", "TrendingDown",
      "FileText", "FileDown", "FileCodeCorner", "FileBraces", "FileCheckCorner",
      "FolderOpen", "BookOpen", "ScrollText", "TextAlignStart",
    ],
  },
  {
    title: "Account, settings & contact",
    description: "Settings, billing, theme and contact details.",
    icons: ["Settings", "Settings2", "CreditCard", "Mail", "Phone", "Sun", "Moon"],
  },
];

/* One icon per Accel concept, so the same thing looks the same everywhere.
   The sidebar's product areas come first (src/components/app/nav-groups.ts). */
export interface IconMeaning {
  concept: string;
  icon: string;
  where?: string;
}

export const ACCEL_MEANINGS: IconMeaning[] = [
  { concept: "Dashboard", icon: "LayoutDashboard", where: "Sidebar" },
  { concept: "Live monitoring", icon: "Video", where: "Sidebar" },
  { concept: "Recordings", icon: "Film", where: "Sidebar" },
  { concept: "Detection Feed · detection alert", icon: "TriangleAlert", where: "Sidebar, alerts" },
  { concept: "Site", icon: "MapPin", where: "Sidebar group, location lines" },
  { concept: "Site management · building", icon: "Building2", where: "Sidebar" },
  { concept: "Camera", icon: "Cctv", where: "Sidebar, camera lists" },
  { concept: "NVR · storage device", icon: "HardDrive", where: "Sidebar" },
  { concept: "Model", icon: "Brain", where: "Sidebar" },
  { concept: "Rule", icon: "BookOpen", where: "Sidebar" },
  { concept: "Incident case", icon: "FolderOpen", where: "Sidebar" },
  { concept: "Run analysis", icon: "CirclePlay", where: "Sidebar" },
  { concept: "Model deployment", icon: "Cpu", where: "Sidebar" },
  { concept: "Users", icon: "Users", where: "Sidebar" },
  { concept: "Device health", icon: "HeartPulse", where: "Sidebar" },
  { concept: "System configuration", icon: "Settings", where: "Sidebar" },
  { concept: "Activity logs", icon: "ScrollText", where: "Sidebar" },
  { concept: "AI-generated · DIP", icon: "Sparkles", where: "VLM reasoning, AI summaries" },
  { concept: "Live · real-time", icon: "Zap", where: "New-events pill" },
  { concept: "Person", icon: "User" },
  { concept: "Vehicle", icon: "Car" },
  { concept: "Object · asset", icon: "Package" },
  { concept: "Time", icon: "Clock" },
  { concept: "Date", icon: "Calendar" },
  { concept: "Notifications", icon: "Bell" },
  { concept: "Filters", icon: "SlidersHorizontal" },
  { concept: "Search", icon: "Search" },
  { concept: "Dismiss · delete", icon: "Trash2" },
  { concept: "Restore · undo", icon: "RotateCcw" },
  { concept: "Link to a case", icon: "Link2" },
  { concept: "Download · export", icon: "Download" },
  { concept: "Loading", icon: "LoaderCircle", where: "With animate-spin" },
  { concept: "Error", icon: "CircleAlert" },
  { concept: "Warning", icon: "TriangleAlert" },
  { concept: "Success", icon: "CircleCheck" },
  { concept: "Information", icon: "Info" },
  { concept: "Dev-only state tester", icon: "FlaskConical", where: "Prototype tester panels" },
];
