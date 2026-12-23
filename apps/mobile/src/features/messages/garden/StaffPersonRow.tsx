// One colleague in a list: pick them (checkbox) or show them with an action.
import { Garden, GardenAvatar, GardenFonts, PressableScale, gardenCard } from "@/components/garden";
import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { staffRoleLabel, type StaffPerson } from "../staffChatApi";

export function StaffPersonRow({
  person,
  note,
  selected,
  onToggle,
  right,
}: {
  person: StaffPerson;
  /** Added after the role, e.g. "Group owner". */
  note?: string;
  selected?: boolean;
  /** Makes the row a checkbox. */
  onToggle?: () => void;
  right?: ReactNode;
}) {
  const detail = [staffRoleLabel(person.role), note].filter(Boolean).join(" · ");
  const content = (
    <>
      <GardenAvatar name={person.name} uri={person.photoUrl} seed={person.id} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={st.name} numberOfLines={1}>
          {person.name}
        </Text>
        <Text style={st.detail} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      {onToggle ? (
        <View style={[st.box, selected && st.boxOn]}>
          {selected ? <Ionicons name="checkmark" size={16} color={Garden.white} /> : null}
        </View>
      ) : (
        right
      )}
    </>
  );
  if (!onToggle) return <View style={st.row}>{content}</View>;
  return (
    <PressableScale
      haptics="select"
      pressedScale={0.98}
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={`${person.name}, ${detail}`}
      style={[st.row, selected && st.rowOn]}
    >
      {content}
    </PressableScale>
  );
}

const st = StyleSheet.create({
  row: { ...gardenCard, borderRadius: 22, flexDirection: "row", alignItems: "center", gap: 12, padding: 10, minHeight: 66 },
  rowOn: { borderColor: Garden.sage, backgroundColor: "#f3f8f3" },
  name: { fontFamily: GardenFonts.bodyBold, fontSize: 15.5, color: Garden.ink },
  detail: { fontFamily: GardenFonts.bodySemi, fontSize: 12.5, color: Garden.muted },
  box: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: Garden.line,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },
  boxOn: { backgroundColor: Garden.sage, borderColor: Garden.sage },
});
