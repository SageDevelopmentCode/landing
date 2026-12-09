// "Posted by" row for event detail sheets and the Parent badge for event lists.
// Shared by the calendars and both Homes.
import { Garden, GardenAvatar, GardenFonts, Pill } from "@/components/garden";
import { StyleSheet, Text, View } from "react-native";
import type { EventAuthor } from "../useEventAuthors";

/** Marks an event shared by a parent rather than the school. */
export function ParentBadge() {
  return (
    <Pill tint="butter" style={s.badge}>
      Parent
    </Pill>
  );
}

/** Renders nothing for school events with no author. */
export function EventAuthorRow({ author }: { author: EventAuthor | undefined }) {
  if (!author) return null;
  return (
    <View
      style={s.row}
      accessible
      accessibilityLabel={`Posted by ${author.name}${author.isParent ? ", parent" : ""}`}
    >
      <GardenAvatar name={author.name} uri={author.imageUrl} seed={author.id} size={38} />
      <View style={{ flex: 1 }}>
        <Text style={s.sub}>Posted by</Text>
        <View style={s.nameLine}>
          <Text style={s.name}>{author.name}</Text>
          {author.isParent ? <ParentBadge /> : null}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  badge: { alignSelf: "center", paddingHorizontal: 8, paddingVertical: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 8, minHeight: 44 },
  sub: { fontFamily: GardenFonts.body, fontSize: 13, color: Garden.soft },
  nameLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 8, rowGap: 4 },
  name: { flexShrink: 1, fontFamily: GardenFonts.bodyBold, fontSize: 15, color: Garden.ink },
});
