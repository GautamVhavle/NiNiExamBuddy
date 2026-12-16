// Shared helper for studio HTML artifacts: turns a finished artifact into the
// small metadata object stored on records and sent to the library cards.
import type { StudioArtifact, StudioArtifactMeta } from '@shared/types'

/** Picks the metadata fields of a finished artifact (drops kind/html/repaired). */
export function metaFromArtifact(artifact: StudioArtifact): StudioArtifactMeta {
  const meta: StudioArtifactMeta = {
    title: artifact.title,
    topic: artifact.topic,
    description: artifact.description,
  }
  if (artifact.mechanic) meta.mechanic = artifact.mechanic
  if (artifact.artStyle) meta.artStyle = artifact.artStyle
  if (artifact.howToPlay && artifact.howToPlay.length > 0) meta.howToPlay = artifact.howToPlay
  return meta
}
