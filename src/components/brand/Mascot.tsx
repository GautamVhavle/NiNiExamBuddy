import { cn } from 'cn'
import { motion } from 'motion/react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { copy } from '@/copy'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

export type MascotMood = 'default' | 'thinking' | 'smug' | 'shocked' | 'sleepy' | 'peek'

export const MASCOT_MOODS: readonly MascotMood[] = [
  'default',
  'thinking',
  'smug',
  'shocked',
  'sleepy',
  'peek',
]

export type MascotProps = {
  mood?: MascotMood
  size?: 'sm' | 'default' | 'lg' | 'xl'
  className?: string
  alt?: string
  decorative?: boolean
}

const avatarSize = (size: MascotProps['size']): 'sm' | 'default' | 'lg' => {
  if (size === 'sm') return 'sm'
  if (size === 'lg' || size === 'xl') return 'lg'
  return 'default'
}

/** NiNi's avatar, suitable for `MessageAvatar` (docs/ai-elements.md §1.5). */
export function Mascot({
  mood = 'default',
  size = 'default',
  className,
  alt,
  decorative = true,
}: MascotProps) {
  const { reduced } = useMotionPrefs()
  const label = decorative ? '' : (alt ?? copy.common.mascotAlt)

  return (
    <motion.span
      key={mood}
      data-slot="mascot"
      data-mood={mood}
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: duration.fast, ease: ease.out }}
      className="inline-flex shrink-0"
    >
      <Avatar
        size={avatarSize(size)}
        className={cn('bg-paper after:border-foreground/30', size === 'xl' && 'size-12', className)}
      >
        <AvatarImage
          src={`/assets/nini/${mood}.svg`}
          alt={label}
          className="object-contain p-0.5"
        />
        <AvatarFallback className="bg-paper font-hand text-foreground">🦉</AvatarFallback>
      </Avatar>
    </motion.span>
  )
}
