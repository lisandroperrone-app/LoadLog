import { ExerciseCategory } from '../types/tracker';

export interface CategoryTagStyle {
  isDark: boolean;
  bgClass: string;
  hoverBgClass: string;
  textClass: string;
  mutedTextClass: string;
  subduedTextClass: string;
  altIconClass: string;
  buttonHoverClass: string;
  borderClass: string;
  tabBarBgClass: string;
  tabInactiveClass: string;
  altBtnClass: string;
  innerBorderClass: string;
  dividerClass: string;
  handleClass: string;
  sectionBgClass: string;
  sectionHeaderBgClass: string;
  sectionRowHoverClass: string;
  sectionRowActiveClass: string;
  sectionDividerClass: string;
  sectionAccentTextClass: string;
  sectionPositiveTextClass: string;
  sectionNegativeTextClass: string;
  fieldBgClass: string;
  fieldTextClass: string;
  fieldBorderClass: string;
  primaryActionClass: string;
  softIconBgClass: string;
  softIconTextClass: string;
}

export const CATEGORY_TAG_STYLES: Record<ExerciseCategory, CategoryTagStyle> = {
  Chest: {
    isDark: true,
    bgClass: 'bg-[#B4436C]',
    hoverBgClass: 'hover:bg-[#a33b61]',
    textClass: 'text-white',
    mutedTextClass: 'text-white/85',
    subduedTextClass: 'text-white/75',
    altIconClass: 'text-orange-300',
    buttonHoverClass: 'hover:bg-black/10',
    borderClass: 'border border-black/10',
    tabBarBgClass: 'bg-black/15',
    tabInactiveClass: 'text-white/85 hover:text-white',
    altBtnClass: 'bg-white/15 border border-white/25 text-white hover:bg-white/25',
    innerBorderClass: 'border-white/15',
    dividerClass: 'border-white/20',
    handleClass: 'bg-white/40',
    sectionBgClass: 'bg-[#9C355A]',
    sectionHeaderBgClass: 'bg-[#8B2D4F]',
    sectionRowHoverClass: 'hover:bg-white/10',
    sectionRowActiveClass: 'bg-white/15 hover:bg-white/20',
    sectionDividerClass: 'divide-white/15',
    sectionAccentTextClass: 'text-amber-300',
    sectionPositiveTextClass: 'text-emerald-300',
    sectionNegativeTextClass: 'text-amber-300',
    fieldBgClass: 'bg-[#8B2D4F]',
    fieldTextClass: 'text-white placeholder:text-white/60',
    fieldBorderClass: 'border-white/20',
    primaryActionClass: 'bg-white text-slate-900 hover:bg-white/90',
    softIconBgClass: 'bg-rose-100/80',
    softIconTextClass: 'text-[#B4436C]',
  },
  Back: {
    isDark: true,
    bgClass: 'bg-[#04395E]',
    hoverBgClass: 'hover:bg-[#064572]',
    textClass: 'text-white',
    mutedTextClass: 'text-white/80',
    subduedTextClass: 'text-white/70',
    altIconClass: 'text-orange-400',
    buttonHoverClass: 'hover:bg-white/10',
    borderClass: 'border border-black/15',
    tabBarBgClass: 'bg-white/10',
    tabInactiveClass: 'text-white/80 hover:text-white',
    altBtnClass: 'bg-white/15 border border-white/25 text-white hover:bg-white/25',
    innerBorderClass: 'border-white/15',
    dividerClass: 'border-white/15',
    handleClass: 'bg-white/35',
    sectionBgClass: 'bg-[#094A78]',
    sectionHeaderBgClass: 'bg-[#073E66]',
    sectionRowHoverClass: 'hover:bg-white/10',
    sectionRowActiveClass: 'bg-white/15 hover:bg-white/20',
    sectionDividerClass: 'divide-white/15',
    sectionAccentTextClass: 'text-amber-300',
    sectionPositiveTextClass: 'text-emerald-300',
    sectionNegativeTextClass: 'text-amber-300',
    fieldBgClass: 'bg-[#073E66]',
    fieldTextClass: 'text-white placeholder:text-white/60',
    fieldBorderClass: 'border-white/20',
    primaryActionClass: 'bg-white text-slate-900 hover:bg-white/90',
    softIconBgClass: 'bg-sky-100/90',
    softIconTextClass: 'text-[#04395E]',
  },
  Shoulders: {
    isDark: true,
    bgClass: 'bg-[#70A288]',
    hoverBgClass: 'hover:bg-[#64957b]',
    textClass: 'text-white',
    mutedTextClass: 'text-white/90',
    subduedTextClass: 'text-white/80',
    altIconClass: 'text-orange-300',
    buttonHoverClass: 'hover:bg-black/10',
    borderClass: 'border border-black/10',
    tabBarBgClass: 'bg-black/15',
    tabInactiveClass: 'text-white/85 hover:text-white',
    altBtnClass: 'bg-white/20 border border-white/30 text-white hover:bg-white/30',
    innerBorderClass: 'border-white/20',
    dividerClass: 'border-white/25',
    handleClass: 'bg-white/45',
    sectionBgClass: 'bg-[#5B8C73]',
    sectionHeaderBgClass: 'bg-[#507D66]',
    sectionRowHoverClass: 'hover:bg-white/10',
    sectionRowActiveClass: 'bg-white/15 hover:bg-white/20',
    sectionDividerClass: 'divide-white/20',
    sectionAccentTextClass: 'text-amber-200',
    sectionPositiveTextClass: 'text-emerald-100',
    sectionNegativeTextClass: 'text-amber-200',
    fieldBgClass: 'bg-[#507D66]',
    fieldTextClass: 'text-white placeholder:text-white/65',
    fieldBorderClass: 'border-white/25',
    primaryActionClass: 'bg-white text-slate-900 hover:bg-white/90',
    softIconBgClass: 'bg-emerald-100/80',
    softIconTextClass: 'text-[#3F7259]',
  },
  Legs: {
    isDark: false,
    bgClass: 'bg-[#D4DCFF]',
    hoverBgClass: 'hover:bg-[#c5d0ff]',
    textClass: 'text-slate-900',
    mutedTextClass: 'text-slate-700',
    subduedTextClass: 'text-slate-600',
    altIconClass: 'text-orange-600',
    buttonHoverClass: 'hover:bg-slate-900/5',
    borderClass: 'border border-indigo-200/80',
    tabBarBgClass: 'bg-slate-900/10',
    tabInactiveClass: 'text-slate-700 hover:text-slate-950',
    altBtnClass: 'bg-white/85 border border-slate-900/15 text-slate-800 hover:bg-white',
    innerBorderClass: 'border-indigo-300/70',
    dividerClass: 'border-slate-900/10',
    handleClass: 'bg-slate-900/20',
    sectionBgClass: 'bg-[#E5EAFF]',
    sectionHeaderBgClass: 'bg-[#DBE2FF]',
    sectionRowHoverClass: 'hover:bg-indigo-950/5',
    sectionRowActiveClass: 'bg-white/60 hover:bg-white/80',
    sectionDividerClass: 'divide-indigo-300/60',
    sectionAccentTextClass: 'text-orange-600',
    sectionPositiveTextClass: 'text-emerald-700',
    sectionNegativeTextClass: 'text-amber-700',
    fieldBgClass: 'bg-[#F0F3FF]',
    fieldTextClass: 'text-slate-900 placeholder:text-slate-500',
    fieldBorderClass: 'border-indigo-300/80',
    primaryActionClass: 'bg-slate-900 text-white hover:bg-slate-800',
    softIconBgClass: 'bg-[#D4DCFF]/75',
    softIconTextClass: 'text-[#3F51B5]',
  },
  Arms: {
    isDark: false,
    bgClass: 'bg-[#F7E733]',
    hoverBgClass: 'hover:bg-[#efe024]',
    textClass: 'text-slate-950',
    mutedTextClass: 'text-slate-800',
    subduedTextClass: 'text-slate-700',
    altIconClass: 'text-orange-600',
    buttonHoverClass: 'hover:bg-slate-950/5',
    borderClass: 'border border-yellow-400/70',
    tabBarBgClass: 'bg-slate-950/10',
    tabInactiveClass: 'text-slate-800 hover:text-slate-950',
    altBtnClass: 'bg-white/85 border border-slate-950/15 text-slate-900 hover:bg-white',
    innerBorderClass: 'border-yellow-600/25',
    dividerClass: 'border-slate-950/15',
    handleClass: 'bg-slate-950/20',
    sectionBgClass: 'bg-[#FAF073]',
    sectionHeaderBgClass: 'bg-[#F5E95B]',
    sectionRowHoverClass: 'hover:bg-slate-950/5',
    sectionRowActiveClass: 'bg-white/55 hover:bg-white/75',
    sectionDividerClass: 'divide-yellow-600/20',
    sectionAccentTextClass: 'text-orange-700',
    sectionPositiveTextClass: 'text-emerald-800',
    sectionNegativeTextClass: 'text-amber-800',
    fieldBgClass: 'bg-[#FCF59C]',
    fieldTextClass: 'text-slate-950 placeholder:text-slate-600',
    fieldBorderClass: 'border-yellow-600/30',
    primaryActionClass: 'bg-slate-900 text-white hover:bg-slate-800',
    softIconBgClass: 'bg-amber-100/90',
    softIconTextClass: 'text-[#9A7400]',
  },
  Core: {
    isDark: true,
    bgClass: 'bg-[#334155]',
    hoverBgClass: 'hover:bg-[#3e4f66]',
    textClass: 'text-white',
    mutedTextClass: 'text-white/80',
    subduedTextClass: 'text-white/70',
    altIconClass: 'text-orange-400',
    buttonHoverClass: 'hover:bg-white/10',
    borderClass: 'border border-black/15',
    tabBarBgClass: 'bg-black/20',
    tabInactiveClass: 'text-white/80 hover:text-white',
    altBtnClass: 'bg-white/15 border border-white/25 text-white hover:bg-white/25',
    innerBorderClass: 'border-white/15',
    dividerClass: 'border-white/15',
    handleClass: 'bg-white/35',
    sectionBgClass: 'bg-[#263244]',
    sectionHeaderBgClass: 'bg-[#1E293B]',
    sectionRowHoverClass: 'hover:bg-white/10',
    sectionRowActiveClass: 'bg-white/15 hover:bg-white/20',
    sectionDividerClass: 'divide-white/15',
    sectionAccentTextClass: 'text-amber-300',
    sectionPositiveTextClass: 'text-emerald-300',
    sectionNegativeTextClass: 'text-amber-300',
    fieldBgClass: 'bg-[#1E293B]',
    fieldTextClass: 'text-white placeholder:text-white/60',
    fieldBorderClass: 'border-white/20',
    primaryActionClass: 'bg-white text-slate-900 hover:bg-white/90',
    softIconBgClass: 'bg-slate-200/80',
    softIconTextClass: 'text-[#334155]',
  },
};

export function getCategoryTagStyle(category: ExerciseCategory): CategoryTagStyle {
  return CATEGORY_TAG_STYLES[category] ?? CATEGORY_TAG_STYLES.Chest;
}
