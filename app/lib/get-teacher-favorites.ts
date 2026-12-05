import { createAdminClient } from "@/app/lib/supabase-server";
import type { FavoriteLists, TeacherFavorites } from "@/shared/parent/teacher-favorites";

/**
 * Every teacher's favorites (teachers.teacher_favorites, edited by staff in the
 * mobile app) with their name and photo, in display order. Same lookup as
 * mobile's teacherFavoritesStore. The section is decorative, so errors return [].
 */
export async function getTeacherFavorites(): Promise<TeacherFavorites[]> {
  const adminClient = createAdminClient();
  const { data, error } = await adminClient
    .schema("teachers")
    .from("teacher_favorites")
    .select("user_id, favorites, wish")
    .order("sort_order");
  if (error || !data || data.length === 0) return [];
  const rows = data as { user_id: string; favorites: FavoriteLists | null; wish: string | null }[];

  const { data: users, error: usersError } = await adminClient
    .schema("admin")
    .from("users")
    .select("id, full_name, profile_image_url")
    .in(
      "id",
      rows.map((r) => r.user_id),
    );
  if (usersError || !users) return [];
  const byId = new Map(
    (users as { id: string; full_name: string | null; profile_image_url: string | null }[]).map((u) => [u.id, u]),
  );

  const teachers: TeacherFavorites[] = [];
  for (const r of rows) {
    const u = byId.get(r.user_id);
    if (!u?.full_name) continue;
    teachers.push({
      userId: r.user_id,
      fullName: u.full_name,
      photoUrl: u.profile_image_url,
      favorites: r.favorites ?? {},
      wish: r.wish?.trim() || undefined,
    });
  }
  return teachers;
}
