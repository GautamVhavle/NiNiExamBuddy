import { useParams } from 'react-router'
import { RoutePlaceholder } from '@/features/shell/RoutePlaceholder'
import { copy } from '@/copy'

/** Placeholder `/characters` + `/characters/:id` — the studio lands in Task 8.2. */
export default function CharactersRoute() {
  const { id } = useParams()

  if (id) {
    return (
      <RoutePlaceholder
        title={
          <>
            {copy.nav.character}{' '}
            <span className="text-muted-foreground">· {id}</span>
          </>
        }
        sectionTitle={copy.placeholders.characterTitle}
        description={copy.placeholders.character}
      />
    )
  }

  return (
    <RoutePlaceholder
      title={copy.nav.characters}
      sectionTitle={copy.placeholders.charactersTitle}
      description={copy.empty.characters}
    />
  )
}
