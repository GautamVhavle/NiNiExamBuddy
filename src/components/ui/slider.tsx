import type * as React from "react"
import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "cn"

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  "aria-label": ariaLabel,
  getAriaValueText,
  thumbLabel,
  ...props
}: SliderPrimitive.Root.Props & {
  /** Optional decorative node rendered above each thumb (e.g. a level emoji). */
  thumbLabel?: (index: number) => React.ReactNode
  /** Optional spoken value text for the nested range input (e.g. "50 Dimaag Points"). */
  getAriaValueText?: (formattedValue: string, value: number, index: number) => string
}) {
  const _values = Array.isArray(value)
    ? value
    : Array.isArray(defaultValue)
      ? defaultValue
      : [min, max]

  return (
    <SliderPrimitive.Root
      className={cn("data-horizontal:w-full data-vertical:h-full", className)}
      data-slot="slider"
      aria-label={ariaLabel}
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-50 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative grow overflow-hidden rounded-full bg-muted select-none data-horizontal:h-1 data-horizontal:w-full data-vertical:h-full data-vertical:w-1"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-primary select-none data-horizontal:h-full data-vertical:w-full"
          />
        </SliderPrimitive.Track>
        {Array.from({ length: _values.length }, (_, index) => (
          // Base UI forwards aria-label to the nested range input, which is the
          // actual focusable control (aria-label on Root only names the group).
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            key={index}
            getAriaLabel={ariaLabel ? () => String(ariaLabel) : undefined}
            getAriaValueText={getAriaValueText}
            className="relative block size-3 shrink-0 touch-none rounded-full border border-ring bg-background ring-ring/50 transition-[color,box-shadow] select-none after:absolute after:-inset-4 hover:ring-3 focus-visible:ring-3 focus-visible:outline-hidden active:ring-3 disabled:pointer-events-none disabled:opacity-50"
          >
            {thumbLabel ? (
              <span
                aria-hidden="true"
                data-slot="slider-thumb-label"
                className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 text-base leading-none select-none"
              >
                {thumbLabel(index)}
              </span>
            ) : null}
          </SliderPrimitive.Thumb>
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
