// Staff "Edit favorites" — Garden. A teacher edits their own answers (a super
// admin, anyone's), including questions they left blank. Body lives in
// src/features/teacher-favorites/garden/TeacherFavoritesEditor.tsx.
import { TeacherFavoritesEditor } from "@/features/teacher-favorites/garden/TeacherFavoritesEditor";
import { useLocalSearchParams } from "expo-router";

export default function StaffTeacherFavoritesEditRoute() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  return <TeacherFavoritesEditor userId={userId} />;
}
