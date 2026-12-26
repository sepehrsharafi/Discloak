"use client";

import { clsx } from "clsx";
import { Select } from "radix-ui";
import { cities, findCity } from "@/cities";
import type { City } from "@/cities/types";
import { ChangingText } from "@/components/changing-text";
import { Icon } from "@/components/icon";

const countries = [...new Set(cities.map((city) => city.country))];

type Props = {
  value: City;
  onChange: (city: City) => void;
  className?: string;
};

/** Switches to another city. Cities are listed by country. */
export function CityPicker({ value, onChange, className }: Props) {
  return (
    <Select.Root
      value={value.id}
      onValueChange={(id) => {
        const city = findCity(id);
        if (city) onChange(city);
      }}
    >
      <Select.Trigger
        aria-label="City"
        className={clsx("flex items-center gap-1 rounded-full font-semibold", className)}
      >
        {/* On its own it stays empty until JavaScript runs, and then pushes everything next to it aside. */}
        <Select.Value>
          <ChangingText>{value.name}</ChangingText>
        </Select.Value>
        <Icon name="down" className="size-4" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={8}
          collisionPadding={16}
          className="z-50 max-h-(--radix-select-content-available-height) w-56 sm:w-96 origin-(--radix-select-content-transform-origin) overflow-y-auto rounded-3xl bg-surface p-2 text-ink shadow-2xl shadow-midnight/30 motion-safe:animate-appear"
        >
          <Select.Viewport className="sm:columns-2 sm:gap-2">
            {countries.map((country) => (
              <Select.Group key={country} className="break-inside-avoid pb-1">
                <Select.Label className="px-3 pt-2 pb-1 text-small text-quiet">{country}</Select.Label>
                {cities
                  .filter((city) => city.country === country)
                  .map((city) => (
                    <Select.Item
                      key={city.id}
                      value={city.id}
                      className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 font-medium outline-none data-highlighted:bg-wash"
                    >
                      <Select.ItemText>{city.name}</Select.ItemText>
                      <Select.ItemIndicator>
                        <Icon name="check" className="size-4" />
                      </Select.ItemIndicator>
                    </Select.Item>
                  ))}
              </Select.Group>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
