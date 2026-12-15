// Characters.tsx — Settings › Characters (Task 8.3): pick the default study
// buddy from built-ins + custom characters and jump into the studio to edit or
// remix any of them.
import { Link } from 'react-router'
import { PlusIcon, UsersIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { PageSection } from '@/components/layout/PageSection'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Item, ItemActions, ItemContent } from '@/components/ui/item'
import { copy } from '@/copy'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { RoastMeter } from '@/features/personas/PersonaPicker'
import { usePersonas } from '@/features/personas/usePersonas'
import { useSettings } from '@/stores/settings'
import { useSavedFlash } from '../SavedNotice'

export default function CharactersSection() {
  const { all, get } = usePersonas()
  const defaultPersonaId = useSettings((state) => state.defaultPersonaId)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.characters
  const currentDefault = get(defaultPersonaId)

  const choose = (id: string, name: string) => {
    if (id === currentDefault.id) return
    setSettings({ defaultPersonaId: id })
    flash()
    toast.success(section.defaultSet.replace('{name}', name))
  }

  return (
    <PageSection
      eyebrow={section.eyebrow}
      title={section.title}
      description={section.description}
    >
      <div className="flex min-w-0 flex-wrap gap-2">
        <Button
          type="button"
          className="min-h-11"
          nativeButton={false}
          render={<Link to="/characters/new" />}
          aria-label={section.newCharacterAria}
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          {section.newCharacter}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          nativeButton={false}
          render={<Link to="/characters" />}
        >
          <UsersIcon data-icon="inline-start" aria-hidden="true" />
          {section.studioLink}
        </Button>
      </div>

      <ul aria-label={section.listAria} className="flex min-w-0 flex-col gap-2">
        {all.map((persona) => {
          const isDefault = persona.id === currentDefault.id
          const editTo = persona.builtIn
            ? `/characters/new?remix=${encodeURIComponent(persona.id)}`
            : `/characters/${encodeURIComponent(persona.id)}`
          return (
            <li key={persona.id} className="min-w-0">
              <Item
                variant="outline"
                className={cn(
                  'min-h-11 min-w-0 flex-wrap items-center gap-2 rounded-xl bg-card p-3',
                  isDefault && 'border-primary bg-accent/40',
                )}
              >
                <ItemContent className="min-w-0">
                  <button
                    type="button"
                    aria-pressed={isDefault}
                    aria-label={(isDefault ? section.pickedAria : section.pickAria).replace(
                      '{name}',
                      persona.name,
                    )}
                    onClick={() => choose(persona.id, persona.name)}
                    className="flex min-h-11 w-full min-w-0 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <PersonaAvatar persona={persona} size="default" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="min-w-0 truncate font-medium text-foreground">
                          {persona.name}
                        </span>
                        {isDefault ? (
                          <Badge variant="hand" className="shrink-0">
                            {section.isDefault}
                          </Badge>
                        ) : null}
                        <Badge variant="secondary" className="shrink-0">
                          {persona.builtIn ? section.builtInTag : section.customTag}
                        </Badge>
                        <RoastMeter level={persona.sarcasm} />
                      </span>
                      <span className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
                        {persona.tagline}
                      </span>
                    </span>
                  </button>
                </ItemContent>
                <ItemActions className="w-full shrink-0 justify-start gap-2 sm:w-auto sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    nativeButton={false}
                    render={<Link to={editTo} />}
                    aria-label={(persona.builtIn ? section.remixAria : section.editAria).replace(
                      '{name}',
                      persona.name,
                    )}
                  >
                    {persona.builtIn ? section.remix : section.edit}
                  </Button>
                </ItemActions>
              </Item>
            </li>
          )
        })}
      </ul>
    </PageSection>
  )
}
