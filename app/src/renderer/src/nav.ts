import {
  AudioLines,
  Boxes,
  Clapperboard,
  Cloud,
  Cpu,
  FolderKanban,
  Gauge,
  ImageUp,
  LayoutPanelTop,
  Presentation,
  Settings,
  Sparkles,
  UserRound,
  Film,
  type LucideIcon
} from 'lucide-react'
import type { I18nKey } from './i18n'

export type Route =
  | 'dashboard' | 'projects' | 'film' | 'storyboard' | 'character' | 'editor' | 'presentation'
  | 'visual' | 'restoration' | 'sound' | 'vault' | 'comfy' | 'cloud' | 'settings'

export type NavItem = { id: Route; label: I18nKey; icon: LucideIcon; ready: boolean; early?: boolean; phase?: number; blurb?: string }

export const NAV: { group: I18nKey; items: NavItem[] }[] = [
  {
    group: 'group.studio',
    items: [
      { id: 'dashboard', label: 'nav.dashboard', icon: Gauge, ready: true },
      { id: 'projects', label: 'nav.projects', icon: FolderKanban, ready: true }
    ]
  },
  {
    group: 'group.production',
    items: [
      { id: 'film', label: 'nav.film', icon: Clapperboard, ready: false, phase: 14 },
      { id: 'storyboard', label: 'nav.storyboard', icon: LayoutPanelTop, ready: false, phase: 9 },
      { id: 'character', label: 'nav.character', icon: UserRound, ready: false, phase: 9 },
      { id: 'editor', label: 'nav.editor', icon: Film, ready: true, early: true, phase: 10 },
      { id: 'presentation', label: 'nav.presentation', icon: Presentation, ready: false, phase: 12 }
    ]
  },
  {
    group: 'group.image',
    items: [
      { id: 'visual', label: 'nav.visual', icon: Sparkles, ready: false, phase: 5 },
      { id: 'restoration', label: 'nav.restoration', icon: ImageUp, ready: false, phase: 7 }
    ]
  },
  { group: 'group.sound', items: [{ id: 'sound', label: 'nav.sound', icon: AudioLines, ready: false, phase: 11 }] },
  {
    group: 'group.system',
    items: [
      { id: 'vault', label: 'nav.vault', icon: Boxes, ready: false, phase: 5 },
      { id: 'comfy', label: 'nav.comfy', icon: Cpu, ready: true },
      { id: 'cloud', label: 'nav.cloud', icon: Cloud, ready: false, phase: 13 },
      { id: 'settings', label: 'nav.settings', icon: Settings, ready: true }
    ]
  }
]

export const ALL_NAV = NAV.flatMap((g) => g.items)
