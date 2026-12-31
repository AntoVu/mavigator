import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { overlaySurface } from '@/components/map/map-legend';
import { useCategoryColors } from '@/components/map/poi-marker';
import { ThemedText } from '@/components/themed-text';
import { IconButton } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { PopIn } from '@/components/ui/pop-in';
import { FIELD_PILL, HOVER_FILL } from '@/components/ui/ripple';
import { Radius, Spacing, TOUCH_TARGET } from '@/constants/theme';
import { parseRoomQuery, searchBuildings } from '@/data/buildings';
import { useEscape } from '@/hooks/use-escape';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { AMENITY_BADGE_COLOR, AMENITY_BADGE_TEXT, availableAmenities, matchAmenities, type AmenityId } from '@/routing/amenities';

type MapSearchProps = {
  /** A building was picked: open its card. */
  onPickBuilding: (buildingId: string) => void;
  /** "NH 340" was picked: route to that room. */
  onPickRoom: (buildingId: string, room: string) => void;
  /** "Nearest vending machine" was picked: route to the closest one. */
  onPickAmenity: (amenity: AmenityId) => void;
  /** The amenity the search is showing (null when none), so the map can badge the buildings that have it. */
  onShowAmenity?: (amenity: AmenityId | null) => void;
};

// Fixed for the session: which amenities any building has.
const AVAILABLE_LIST = availableAmenities();
const AVAILABLE = new Set<string>(AVAILABLE_LIST.map((amenity) => amenity.id));

// RN's roles leave this one out.
const LISTBOX = { role: 'listbox' } as object;

type Item = { key: string; title: string; detail?: string; icon: IconName; glyph?: string; pick: () => void };

/**
 * The Map tab's search: buildings by name, abbreviation or a name people use (building-aliases.ts), "NH 340"
 * straight to a room, and "vending" or "bathroom" to the nearest one. Opened empty, it offers what can be found
 * nearby. Works by keyboard too: / or Ctrl+K to reach it, arrows and Enter to pick, Esc to leave.
 */
export function MapSearch({ onPickBuilding, onPickRoom, onPickAmenity, onShowAmenity }: MapSearchProps) {
  const theme = useTheme();
  const wide = useWideLayout();
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // The result Enter picks; the arrow keys move it.
  const [active, setActive] = useState(0);
  const root = useRef<View>(null);
  const input = useRef<TextInput>(null);

  const change = (text: string) => {
    setQuery(text);
    setActive(0);
    onShowAmenity?.(matchAmenities(text).find((amenity) => AVAILABLE.has(amenity.id))?.id ?? null);
  };
  const close = () => {
    change('');
    setOpen(false);
    input.current?.blur();
    Keyboard.dismiss();
  };
  useEscape(open, close);

  // A click or tap anywhere else closes it, and still does what it would have done.
  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const outside = (event: PointerEvent) => {
      if (!(root.current as unknown as HTMLElement | null)?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const isFocused = useIsFocused();
  useEffect(() => {
    if (Platform.OS !== 'web' || !isFocused) return;
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.closest?.('input, textarea, [role="dialog"], [aria-modal]');
      const slash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (typing || !(slash || (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)))) return;
      event.preventDefault();
      input.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isFocused]);

  const typed = query.trim();
  const room = parseRoomQuery(query);
  const amenities = matchAmenities(query);
  const missing = amenities.filter((amenity) => !AVAILABLE.has(amenity.id));
  const nearest = typed ? amenities.filter((amenity) => AVAILABLE.has(amenity.id)) : AVAILABLE_LIST;
  const items: Item[] = [
    ...(room
      ? [{
          key: 'room',
          title: `${room.building.abbreviation ?? room.building.name} ${room.room}`,
          detail: `Directions to the room · ${room.building.name}`,
          icon: 'door' as const,
          pick: () => onPickRoom(room.building.id, room.room),
        }]
      : []),
    ...nearest.map((amenity) => ({
      key: amenity.id,
      title: typed ? `Nearest ${amenity.label.toLowerCase()}` : amenity.label,
      detail: typed ? 'From your starting point' : undefined,
      icon: 'misc' as const,
      glyph: amenity.glyph,
      pick: () => onPickAmenity(amenity.id),
    })),
    ...(typed ? searchBuildings(query) : []).map((building) => ({
      key: building.id,
      title: building.name,
      detail: building.description,
      icon: building.category,
      pick: () => onPickBuilding(building.id),
    })),
  ];
  const pick = (item: Item) => {
    close();
    item.pick();
  };

  const onKey = (event: { nativeEvent: { key: string }; preventDefault?: () => void }) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.nativeEvent.key];
    if (!step || !items.length) return;
    event.preventDefault?.();
    setActive((current) => (current + step + items.length) % items.length);
  };

  return (
    <View ref={root} style={styles.root}>
      <View {...FIELD_PILL} style={[styles.pill, overlaySurface(theme)]}>
        <Icon name="search" color={theme.textSecondary} size={20} />
        <TextInput
          ref={input}
          // 16 px keeps iOS Safari from zooming the page in on focus.
          style={[styles.input, { color: theme.text }]}
          placeholder="Search buildings and rooms"
          placeholderTextColor={theme.textSecondary}
          value={query}
          onChangeText={(text) => {
            setOpen(true);
            change(text);
          }}
          onFocus={() => setOpen(true)}
          onKeyPress={onKey}
          onSubmitEditing={() => items[active] && typed && pick(items[active])}
          submitBehavior="submit"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          role="combobox"
          aria-expanded={open}
          aria-controls="map-search-results"
          aria-activedescendant={open && items[active] ? `map-search-${items[active].key}` : undefined}
          accessibilityLabel="Search buildings, rooms and restrooms"
        />
        {open || query ? (
          <IconButton icon="close" label={query ? 'Clear search' : 'Close search'} kind="filled" size={28} onPress={close} />
        ) : wide ? (
          <View aria-hidden style={[styles.key, { borderColor: theme.border }]}>
            <ThemedText type="caption" themeColor="textSecondary">
              /
            </ThemedText>
          </View>
        ) : null}
      </View>

      {open ? (
        <PopIn origin="top">
          <View style={[styles.results, overlaySurface(theme)]}>
            <ScrollView
              nativeID="map-search-results"
              {...LISTBOX}
              aria-label="Results"
              keyboardShouldPersistTaps="handled"
              // Clear of a phone's keyboard, which covers a little under half the screen.
              style={{ maxHeight: wide ? height * 0.7 : height * 0.42 }}
              contentContainerStyle={styles.list}>
              {typed ? null : (
                <ThemedText type="smallBold" themeColor="textSecondary" style={styles.note}>
                  Find the nearest
                </ThemedText>
              )}
              <View style={!typed && styles.grid}>
                {items.map((item, index) => (
                  <Result
                    key={item.key}
                    item={item}
                    compact={!typed}
                    active={wide && index === active}
                    onHover={() => setActive(index)}
                    onPress={() => pick(item)}
                  />
                ))}
              </View>
              {missing.map((amenity) => (
                <ThemedText key={amenity.id} type="small" themeColor="textSecondary" style={styles.note}>
                  No {amenity.plural} are on the indoor maps yet.
                </ThemedText>
              ))}
              {typed && items.length === 0 && missing.length === 0 ? (
                <View style={styles.nothing}>
                  <ThemedText type="label">No match for “{typed}”</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    Try a building’s name or code (NH), or a room like NH 340.
                  </ThemedText>
                </View>
              ) : null}
            </ScrollView>
          </View>
        </PopIn>
      ) : null}
    </View>
  );
}

/** A result, led by its kind's icon in the kind's color, or by an amenity's badge as the map draws it. */
function Result({ item, compact, active, onHover, onPress }: { item: Item; compact: boolean; active: boolean; onHover: () => void; onPress: () => void }) {
  const theme = useTheme();
  const categoryColors = useCategoryColors();
  const { icon } = item;
  const color = icon in categoryColors && icon !== 'misc' ? categoryColors[icon as keyof typeof categoryColors] : theme.primary;
  return (
    <Pressable
      {...HOVER_FILL}
      nativeID={`map-search-${item.key}`}
      role="option"
      aria-selected={active}
      accessibilityLabel={compact ? `Nearest ${item.title.toLowerCase()}` : undefined}
      onHoverIn={onHover}
      onPress={onPress}
      style={[styles.row, compact && styles.half, active && { backgroundColor: theme.backgroundElement }]}>
      {item.glyph ? (
        <View style={styles.badge}>
          <ThemedText style={styles.badgeText}>{item.glyph}</ThemedText>
        </View>
      ) : (
        <Icon name={icon} color={color} size={22} />
      )}
      <View style={styles.words}>
        <ThemedText type={compact ? 'smallBold' : 'label'} numberOfLines={compact ? 2 : 1} style={compact && styles.plain}>
          {item.title}
        </ThemedText>
        {item.detail ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {item.detail}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', zIndex: 2 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    minHeight: 48,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two + 2,
    borderRadius: Radius.pill,
  },
  input: { flex: 1, minWidth: 0, fontSize: 16, paddingVertical: Spacing.two + 2 },
  // The key that jumps here.
  key: { minWidth: 24, height: 24, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginRight: Spacing.one },
  results: { marginTop: Spacing.two, borderRadius: Radius.panel, overflow: 'hidden' },
  list: { padding: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three - 4,
    minHeight: 56,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.two,
    borderRadius: Radius.control,
  },
  half: { width: '50%', minHeight: TOUCH_TARGET + 4 },
  words: { flex: 1, minWidth: 0 },
  plain: { fontWeight: 500, lineHeight: 18 },
  note: { paddingHorizontal: Spacing.two + 2, paddingVertical: Spacing.two },
  nothing: { padding: Spacing.three, gap: Spacing.one },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AMENITY_BADGE_COLOR,
  },
  badgeText: { color: AMENITY_BADGE_TEXT, fontSize: 11, lineHeight: 14, fontWeight: '700' },
});
