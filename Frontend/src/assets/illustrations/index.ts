import type { ComponentType } from 'react'
import { CrowdIllustration } from './CrowdIllustration'
import { FoodIllustration } from './FoodIllustration'
import type { IllustrationProps } from './Frame'
import { HelpIllustration } from './HelpIllustration'
import { OfflineIllustration } from './OfflineIllustration'
import { QuietIllustration } from './QuietIllustration'
import { SceneIllustration } from './SceneIllustration'
import { SuccessIllustration } from './SuccessIllustration'

export type { IllustrationProps }
export { CrowdIllustration, FoodIllustration, HelpIllustration, OfflineIllustration, QuietIllustration, SceneIllustration, SuccessIllustration }

export type IllustrationName = 'scene' | 'food' | 'quiet' | 'help' | 'offline' | 'crowd' | 'success'

export const illustrations: Record<IllustrationName, ComponentType<IllustrationProps>> = {
  scene: SceneIllustration,
  food: FoodIllustration,
  quiet: QuietIllustration,
  help: HelpIllustration,
  offline: OfflineIllustration,
  crowd: CrowdIllustration,
  success: SuccessIllustration,
}

export const illustrationLabels: Record<IllustrationName, string> = {
  scene: 'Scenă',
  food: 'Mâncare',
  quiet: 'Liniște',
  help: 'Ajutor',
  offline: 'Offline',
  crowd: 'Aglomerație',
  success: 'Succes',
}
