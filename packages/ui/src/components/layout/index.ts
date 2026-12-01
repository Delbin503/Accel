// Reusable page-structure components. The Accel app shell (AppLayout,
// AppSidebar, nav groups) lives in components/app — it needs the router,
// brand assets and app components, so it isn't part of the design system.
export {
  PageHeader,
  PageHeaderActions,
  PageHeaderContent,
  PageHeaderDescription,
  PageHeaderMeta,
  PageHeaderTitle,
} from "./PageHeader";
export { MobileTabBar, MobileTabBarItem } from "./MobileTabBar";
export type { MobileTabBarProps, MobileTabBarItemProps } from "./MobileTabBar";
