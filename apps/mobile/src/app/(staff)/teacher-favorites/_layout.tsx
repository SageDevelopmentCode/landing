// Staff Teacher Favorites: the gift guide (index) and the editor (edit), in a
// stack so the editor's unsaved-changes guard can stop swipe-back.
import { Stack } from "expo-router";

export default function StaffTeacherFavoritesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="edit" />
    </Stack>
  );
}
